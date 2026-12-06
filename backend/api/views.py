from django.contrib.auth import get_user_model
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework import generics
from rest_framework import status
from rest_framework.views import APIView
from rest_framework import viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.permissions import IsAdminUser
from rest_framework import filters
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Value
from django.db.models.functions import Concat
from .cv_templates import CV_TEMPLATE_CATALOG
from .cv_processing import CVInputError, analyze_uploaded_cv, generate_cv, generate_account_cv
from .cv_account_data import build_cv_account_data
import os, tempfile, ast
from .permissions import HasPassedTests
from rest_framework.exceptions import ValidationError
from rest_framework.exceptions import PermissionDenied
from rest_framework.exceptions import NotFound
from django.utils import timezone
from datetime import timedelta
from django.conf import settings
from django.http import FileResponse, Http404
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.exceptions import ObjectDoesNotExist
from django.utils.http import urlsafe_base64_decode
from django.contrib.auth.tokens import default_token_generator
from django.contrib.auth.password_validation import validate_password
from django.http import HttpResponse
from openpyxl import Workbook
from rest_framework.pagination import PageNumberPagination
from rest_framework.viewsets import ReadOnlyModelViewSet

from .utils import (
    send_verification_email,
    verify_email_token,
    verify_email_change_token,
    send_password_reset_email,
    get_grade,
    safe_delete_user,
)

from .models import (
    GeneralUserInfo,
    Courses,
    CustomUser,
    PendingEmailChange,
    Languages,
    CareerMap,
)

from .serializers import (
    UserSerializer,
    JobTitleSerializer,
    CustomTokenObtainPairSerializer,
    UserProfileNameSerializer,
    EmailChangeRequestSerializer,
    UserListSerializer,
    UserDetailSerializer,
    LanguageNameSerializer,
    CareerMapSerializer,
)

User = get_user_model()

def download_cv(request, filename):
    temp_dir = tempfile.gettempdir()
    file_path = os.path.join(temp_dir, filename)
    
    if os.path.exists(file_path):
        return FileResponse(open(file_path, 'rb'), 
            as_attachment=True, filename=filename)

    raise Http404("File not found")

def _parse_list_setting(raw_value, fallback):
    if not raw_value:
        return fallback
    try:
        parsed = ast.literal_eval(raw_value)
        if isinstance(parsed, list) and parsed:
            return parsed
    except (ValueError, SyntaxError):
        pass
    return fallback


def _build_user_info(user):
    info = getattr(user, "general_user_info", None)
    general_info = None
    if info is not None:
        general_info = {
            "full_name": info.full_name,
            "occupation": info.occupation,
            "profile_or_career_objective": info.profile_or_career_objective,
            "phone": info.phone,
            "address": info.address,
            "LinkedIn": info.LinkedIn,
            "GitHub": info.GitHub,
            "personal_website_or_portfolio": info.personal_website_or_portfolio,
            "spoken_languages": info.spoken_languages or [],
            "skills": list(info.skills.values_list("skill", flat=True)),
        }
    return {
        "id": user.id,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "is_staff": user.is_staff,
        "is_superuser": user.is_superuser,
        "is_email_verified": user.is_email_verified,
        "date_joined": user.date_joined.isoformat() if user.date_joined else None,
        "motivation_grade": user.motivation_grade,
        "computer_literacy_grade": user.computer_literacy_grade,
        "problem_solving_grade": user.problem_solving_grade,
        "general_info": general_info,
    }


class CareerPathView(viewsets.ModelViewSet):
    permission_classes = [AllowAny]
    queryset = Courses.objects.all()
    serializer_class = JobTitleSerializer


class CVTemplateListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(CV_TEMPLATE_CATALOG)


class CVAccountDataView(APIView):
    """Return the signed-in user's saved CV facts for the future AI engine."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        response = Response(build_cv_account_data(request.user))
        response['Cache-Control'] = 'no-store'
        return response


class PreviewCVCheckView(APIView):
    """Lightweight unauthenticated CV readability pre-check for guest preview."""
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        try:
            analysis = analyze_uploaded_cv(request.FILES.get('file'))
        except CVInputError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception:
            return Response(
                {'error': 'Could not read text from this file.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        analysis['valid'] = True
        analysis['has_linkedin'] = bool(analysis['cv']['personal']['LinkedIn'])
        analysis['has_github'] = bool(analysis['cv']['personal']['GitHub'])
        analysis['message'] = 'CV read locally. Review the extracted sections and improvement suggestions below.'
        return Response(analysis, status=status.HTTP_200_OK)

class BaseCVUploadView(APIView):
    parser_classes = [MultiPartParser, FormParser]
    staff = False

    def post(self, request, *args, **kwargs):
        return generate_cv(request, staff=self.staff)


class UploadCVView(BaseCVUploadView):
    permission_classes = [IsAuthenticated, HasPassedTests]


class GenerateAccountCVView(APIView):
    """Use account facts and local model edits to render a CV without an upload."""
    permission_classes = [IsAuthenticated, HasPassedTests]

    def post(self, request):
        return generate_account_cv(request)


class SubmitAssessmentView(APIView):
    permission_classes = [IsAuthenticated]
    grade_field = None

    def post(self, request):
        user = request.user
        if getattr(user, self.grade_field) is not None:
            raise PermissionDenied("You have already taken this test")
        responses = request.data.get("responses")
        if not isinstance(responses, list):
            raise ValidationError("The responses field must be a list")
        setattr(user, self.grade_field, self.calculate_grade(responses))
        user.save(update_fields=[self.grade_field])
        return Response({"message": "The test result has been saved"})


class SubmitMotivationTestView(SubmitAssessmentView):
    grade_field = 'motivation_grade'

    def calculate_grade(self, responses):
        weights = _parse_list_setting(settings.MOTIVATION_WEIGHTS, [1] * 20)
        if len(responses) != len(weights):
            raise ValidationError("Responses and weights must have the same length")
        if any(not isinstance(value, int) or value < 0 for value in responses):
            raise ValidationError("Answer values must be non-negative integers")
        return round(sum(value * weight for value, weight in zip(responses, weights)) / sum(weights))

class RegisterView(APIView):
    permission_classes = [AllowAny]
    http_method_names = ['post']

    def post(self, request):
        serializer = UserSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            email_confirmation_required = settings.EMAIL_VERIFICATION_REQUIRED and settings.EMAIL_NOTIFICATIONS_ENABLED
            email_sent = bool(getattr(serializer, 'email_sent', False))
            return Response({
                'message': (
                    'Registration successful. Check your email for confirmation.'
                    if email_confirmation_required and email_sent
                    else 'Your account was created, but the confirmation email could not be sent.'
                    if email_confirmation_required
                    else 'Registration successful. You can now sign in without email confirmation.'
                ),
                'email_confirmation_required': email_confirmation_required,
                'email_sent': email_sent,
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, 
            status=status.HTTP_400_BAD_REQUEST)

class VerifyEmailView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        if not (settings.EMAIL_VERIFICATION_REQUIRED and settings.EMAIL_NOTIFICATIONS_ENABLED):
            return Response({
                'message': 'Email verification is disabled. You can sign in directly.',
                'verification_disabled': True,
            })

        token = request.query_params.get('token')
        user_id = verify_email_token(token)
        if not user_id:
            return Response({'error': 'Invalid or expired token'}, 
                status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(id=user_id)
            user.is_email_verified = True
            user.save()
            return Response({'message': 'Email confirmed successfully!'})
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=404)

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


def _get_or_create_oauth_user(email, given_name, family_name):
    """Find or create a verified CustomUser for an OAuth login."""
    user = User.objects.filter(email__iexact=email).first()
    if user is None:
        user = User.objects.create_user(
            email=email,
            first_name=(given_name or 'OAuth')[:40],
            last_name=(family_name or 'User')[:40],
            is_email_verified=True,
        )
    elif not user.is_email_verified:
        user.is_email_verified = True
        user.save(update_fields=['is_email_verified'])
    return user


def _issue_oauth_jwt_response(user):
    from rest_framework_simplejwt.tokens import RefreshToken

    refresh = RefreshToken.for_user(user)
    return Response(
        {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'is_staff': user.is_staff,
            'user_info': _build_user_info(user),
        },
        status=status.HTTP_200_OK,
    )


class GoogleAuthView(APIView):
    """Verify a Google ID token or OAuth2 access token and issue SimpleJWT tokens."""
    permission_classes = [AllowAny]

    def post(self, request):
        import httpx

        credential = request.data.get('credential')
        access_token = request.data.get('access_token')
        if not credential and not access_token:
            return Response(
                {'error': 'Google credential or access_token is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        google_client_id = os.getenv('GOOGLE_CLIENT_ID', '').strip()
        try:
            with httpx.Client(timeout=10.0) as client:
                if credential:
                    resp = client.get(
                        'https://oauth2.googleapis.com/tokeninfo',
                        params={'id_token': credential},
                    )
                    if resp.status_code != 200:
                        return Response(
                            {'error': 'Invalid Google ID token.'},
                            status=status.HTTP_401_UNAUTHORIZED,
                        )
                    info = resp.json()
                    if google_client_id and info.get('aud') != google_client_id:
                        return Response(
                            {'error': 'Google token audience mismatch.'},
                            status=status.HTTP_401_UNAUTHORIZED,
                        )
                    email_verified = str(info.get('email_verified', '')).lower() == 'true'
                else:
                    resp = client.get(
                        'https://www.googleapis.com/oauth2/v3/userinfo',
                        headers={'Authorization': f'Bearer {access_token}'},
                    )
                    if resp.status_code != 200:
                        return Response(
                            {'error': 'Invalid Google access token.'},
                            status=status.HTTP_401_UNAUTHORIZED,
                        )
                    info = resp.json()
                    email_verified = bool(info.get('email_verified'))
        except httpx.HTTPError:
            return Response(
                {'error': 'Could not reach Google authentication service.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        email = (info.get('email') or '').strip().lower()
        if not email or not email_verified:
            return Response(
                {'error': 'Google account email is missing or not verified.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        given_name = (info.get('given_name') or '').strip()
        family_name = (info.get('family_name') or '').strip()
        if not given_name and info.get('name'):
            parts = info['name'].strip().split(None, 1)
            given_name = parts[0]
            family_name = parts[1] if len(parts) > 1 else 'User'

        user = _get_or_create_oauth_user(email, given_name or 'Google', family_name or 'User')
        return _issue_oauth_jwt_response(user)


class GitHubAuthView(APIView):
    """Exchange a GitHub OAuth code for an access token and issue SimpleJWT tokens."""
    permission_classes = [AllowAny]

    def post(self, request):
        import httpx

        code = request.data.get('code')
        redirect_uri = request.data.get('redirect_uri')
        if not code:
            return Response(
                {'error': 'GitHub authorization code is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        client_id = os.getenv('GITHUB_CLIENT_ID', '').strip()
        client_secret = os.getenv('GITHUB_CLIENT_SECRET', '').strip()
        if not client_id or not client_secret:
            return Response(
                {'error': 'GitHub OAuth is not configured on the server.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            with httpx.Client(timeout=10.0) as client:
                token_payload = {
                    'client_id': client_id,
                    'client_secret': client_secret,
                    'code': code,
                }
                if redirect_uri:
                    token_payload['redirect_uri'] = redirect_uri

                token_resp = client.post(
                    'https://github.com/login/oauth/access_token',
                    json=token_payload,
                    headers={'Accept': 'application/json'},
                )
                if token_resp.status_code != 200:
                    return Response(
                        {'error': 'Failed to exchange GitHub authorization code.'},
                        status=status.HTTP_401_UNAUTHORIZED,
                    )
                gh_token = token_resp.json().get('access_token')
                if not gh_token:
                    return Response(
                        {'error': token_resp.json().get('error_description', 'Invalid GitHub code.')},
                        status=status.HTTP_401_UNAUTHORIZED,
                    )

                gh_headers = {
                    'Authorization': f'Bearer {gh_token}',
                    'Accept': 'application/vnd.github+json',
                }
                user_resp = client.get('https://api.github.com/user', headers=gh_headers)
                if user_resp.status_code != 200:
                    return Response(
                        {'error': 'Failed to fetch GitHub user profile.'},
                        status=status.HTTP_401_UNAUTHORIZED,
                    )
                gh_user = user_resp.json()

                email = (gh_user.get('email') or '').strip().lower()
                if not email:
                    emails_resp = client.get('https://api.github.com/user/emails', headers=gh_headers)
                    if emails_resp.status_code == 200:
                        verified_emails = [
                            e for e in emails_resp.json() if e.get('verified') and e.get('email')
                        ]
                        primary = next((e for e in verified_emails if e.get('primary')), None)
                        chosen = primary or (verified_emails[0] if verified_emails else None)
                        if chosen:
                            email = chosen['email'].strip().lower()
        except httpx.HTTPError:
            return Response(
                {'error': 'Could not reach GitHub authentication service.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if not email:
            return Response(
                {'error': 'No verified email found on this GitHub account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        full_name = (gh_user.get('name') or gh_user.get('login') or 'GitHub User').strip()
        parts = full_name.split(None, 1)
        given_name = parts[0]
        family_name = parts[1] if len(parts) > 1 else 'User'

        user = _get_or_create_oauth_user(email, given_name, family_name)
        return _issue_oauth_jwt_response(user)

class ResendVerificationEmailView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not (settings.EMAIL_VERIFICATION_REQUIRED and settings.EMAIL_NOTIFICATIONS_ENABLED):
            return Response({
                'error': 'Email verification is disabled. You can sign in directly.'
            }, status=status.HTTP_410_GONE)

        email = request.data.get('email')
        if not email:
            return Response({'error': 'Email is required.'}, 
                status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({'error': 'User with this email does not exist.'}, 
                status=404)

        if user.is_email_verified:
            return Response({'message': 'Email is already verified.'})

        now = timezone.now()
        if user.last_verification_email_sent and now - user.last_verification_email_sent < timedelta(minutes=2):
            return Response({'error': 'Please wait before resending the email.'}, 
                status=429)

        verify_url = send_verification_email(user) # FOR TESTING PURPOSES ONLY !!!
        user.last_verification_email_sent = now
        user.save()

        return Response({'message': 'Verification email resent successfully.',
            'verify_email_url': verify_url # FOR TESTING PURPOSES ONLY !!!
            }, status=200)

class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        old_password = request.data.get('old_password')
        new_password = request.data.get('new_password')

        # Check if old password is correct
        if not user.check_password(old_password):
            return Response({'error': 'Incorrect current password'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check the replacement password against Django's validators.
        try:
            validate_password(new_password, user)
        except DjangoValidationError as e:
            raise ValidationError({'password': e.messages})

        # Store the replacement password on the signed-in account.
        user.set_password(new_password)
        user.save()
        return Response({'message': 'Password changed successfully'
        }, status=status.HTTP_200_OK)

class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not settings.EMAIL_NOTIFICATIONS_ENABLED:
            return Response({
                'error': 'Email notifications are temporarily disabled, so password reset by email is unavailable.'
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        email = request.data.get('email')
        reset_url = None

        try:
            user = User.objects.get(email=email)
            reset_url = send_password_reset_email(user)
        except User.DoesNotExist:
            # Don't leak info: respond with success anyway
            pass

        payload = {'message': 'If a user with this email exists, a password reset link was sent.'}
        if settings.DEBUG and reset_url:
            payload['reset_url'] = reset_url
        return Response(payload, status=status.HTTP_200_OK)

class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    
    def post(self, request, uidb64, token):
        new_password = request.data.get('new_password')

        # Decode user ID from base64
        try:
            uid = urlsafe_base64_decode(uidb64).decode()
            user = User.objects.get(pk=uid)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response({'error': 'Invalid reset link'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check reset token
        if not default_token_generator.check_token(user, token):
            return Response({'error': 'Invalid or expired token'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check the reset password against Django's validators.
        try:
            validate_password(new_password, user)
        except DjangoValidationError as e:
            raise ValidationError({'password': e.messages})

        # Store the reset password after the token has been accepted.
        user.set_password(new_password)
        user.save()
        return Response({'message': 'Password has been reset successfully'
        }, status=status.HTTP_200_OK)

class DeleteAccountView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        user = request.user
        password = request.data.get('password')

        if not password:
            raise ValidationError({'password': 'Password is required to delete account.'})

        if not user.check_password(password):
            raise ValidationError({'password': 'Incorrect password.'})

        # Use the safe delete function here
        safe_delete_user(user)

        return Response({
            "success": True,
            "message": "Your account has been deleted"
        }, status=status.HTTP_200_OK)

class UpdateProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def _update(self, request):
        user = request.user
        serializer = UserProfileNameSerializer(user, data=request.data, partial=True)

        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        serializer.save()

        info_fields = (
            "occupation",
            "phone",
            "address",
            "LinkedIn",
            "GitHub",
            "personal_website_or_portfolio",
            "profile_or_career_objective",
        )
        incoming_info = {
            field: request.data[field]
            for field in info_fields
            if field in request.data
        }
        if incoming_info:
            info, _ = GeneralUserInfo.objects.get_or_create(
                user=user,
                defaults={
                    "full_name": f"{user.first_name} {user.last_name}".strip() or user.email,
                    "email": user.email,
                    "new_profile": "",
                },
            )
            for field, val in incoming_info.items():
                setattr(info, field, val if val != "" else None)
            info.full_name = f"{user.first_name} {user.last_name}".strip() or info.full_name
            info.save()

        return Response(
            {
                "message": "Profile updated successfully",
                "user_info": _build_user_info(user),
            },
            status=status.HTTP_200_OK,
        )

    def put(self, request):
        return self._update(request)

    def patch(self, request):
        return self._update(request)

class RequestEmailChangeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = EmailChangeRequestSerializer(data=request.data)
        if serializer.is_valid():
            new_email = serializer.validated_data['new_email']
            if not settings.EMAIL_VERIFICATION_REQUIRED:
                user = request.user
                user.email = new_email
                user.is_email_verified = True
                user.save(update_fields=['email', 'is_email_verified'])
                PendingEmailChange.objects.filter(user=user).delete()
                return Response({
                    'message': 'Email updated without confirmation.',
                    'email': user.email,
                })

            if not settings.EMAIL_NOTIFICATIONS_ENABLED:
                return Response({
                    'error': 'Email notifications are temporarily disabled, so email changes cannot be confirmed.'
                }, status=status.HTTP_503_SERVICE_UNAVAILABLE)

            obj, _ = PendingEmailChange.objects.update_or_create(
                user=request.user,
                defaults={'new_email': new_email}
            )
            # Request confirmation of new email
            verify_url = send_verification_email(request.user, new_email)
            return Response({'message': 'Confirmation email sent.',
            'verify_email_url': verify_url # FOR TESTING PURPOSES ONLY !!!
            })
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ConfirmEmailChangeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not (settings.EMAIL_VERIFICATION_REQUIRED and settings.EMAIL_NOTIFICATIONS_ENABLED):
            return Response({
                'error': 'Email confirmation is disabled. Change your email directly in settings.'
            }, status=status.HTTP_410_GONE)

        token = request.query_params.get('token')
        user, email = verify_email_change_token(token) # Token verification

        if not user or not email:
            return Response({'message': 'Invalid or expired token.'}, 
                status=status.HTTP_400_BAD_REQUEST)

        # Check if there is a pending email change
        try:
            pending = PendingEmailChange.objects.get(user=user, new_email=email)
        except PendingEmailChange.DoesNotExist:
            return Response({'message': 'No pending email change found.'}, 
                status=status.HTTP_400_BAD_REQUEST)

        # Check the expiration date of the request to change email
        if pending.is_expired():
            pending.delete()
            return Response({'message': 'Email change request expired.'}, 
                status=status.HTTP_400_BAD_REQUEST)

        user.email = email
        user.save()
        pending.delete()
        return Response({'message': 'Email successfully updated.'})

class SubmitMultipleChoiceTestView(SubmitAssessmentView):
    answers_setting = None
    default_answers = None

    def calculate_grade(self, responses):
        correct_answers = _parse_list_setting(getattr(settings, self.answers_setting), self.default_answers)
        if len(responses) != len(correct_answers):
            raise ValidationError("Number of responses does not match number of correct answers")
        if any(not isinstance(value, str) or value not in {'A', 'B', 'C', 'D'} for value in responses):
            raise ValidationError("Answer values must be letters A...D")
        return get_grade(sum(value == correct for value, correct in zip(responses, correct_answers)))


class SubmitLiteracyTestView(SubmitMultipleChoiceTestView):
    grade_field = 'computer_literacy_grade'
    answers_setting = 'LITERACY_CORRECT_ANSWERS'
    default_answers = ["B", "C", "C", "B", "D", "B", "B", "A", "C", "C"]


class SubmitLogicTestView(SubmitMultipleChoiceTestView):
    grade_field = 'problem_solving_grade'
    answers_setting = 'LOGIC_CORRECT_ANSWERS'
    default_answers = ["B", "B", "B", "B", "A", "A", "B", "C", "C", "C"]

class PassedTestsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        passed_tests = [
            user.motivation_grade is not None,
            user.computer_literacy_grade is not None,
            user.problem_solving_grade is not None
        ]
        return Response({"response": passed_tests})

class ShowProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"user_info": _build_user_info(request.user)})


@api_view(['GET'])
@permission_classes([IsAdminUser])
def export_students_to_excel(request):
    users = User.objects.filter(
        is_staff=False, 
        is_superuser=False, 
        is_email_verified=True
    ).select_related('general_user_info')

    wb = Workbook()
    ws = wb.active
    ws.title = "Students"

    headers = [
        "ID", "First name", "Last name", "Occupation", 
        "Motivation", "Computer literacy", "Problem solving",
        "Email", "Phone", "Date joined",
    ]
    ws.append(headers)

    for user in users:
        info = getattr(user, 'general_user_info', None)

        row = [
            user.id,            
            user.first_name,
            user.last_name,
            info.occupation if info else '',
            user.motivation_grade,
            user.computer_literacy_grade,
            user.problem_solving_grade,
            user.email,
            info.phone if info else '',
            user.date_joined.strftime("%Y-%m-%d"),
        ]
        ws.append(row)

    response = HttpResponse(
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    response['Content-Disposition'] = 'attachment; filename=students_export.xlsx'
    wb.save(response)
    return response

class ClearTestsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        user.motivation_grade = None
        user.computer_literacy_grade = None
        user.problem_solving_grade = None
        user.save()

        return Response({
            "message": "The test results have been deleted."
        })

class UploadCVByStaffView(BaseCVUploadView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    staff = True


class CustomPagination(PageNumberPagination):
    page_size = int(os.getenv('DRF_PAGE_SIZE', 50))

class VerifiedTestedUserListView(generics.ListAPIView):
    serializer_class = UserListSerializer
    permission_classes = [IsAdminUser]
    queryset = CustomUser.objects.annotate(
        full_name=Concat('first_name', Value(' '), 'last_name')
    )
    filter_backends = [filters.SearchFilter, filters.OrderingFilter, DjangoFilterBackend]
    search_fields = ['first_name', 'last_name', 'email']
    ordering_fields = ['full_name', 'first_name', 'last_name', 'email', 'date_joined']
    ordering = ['date_joined']
    pagination_class = CustomPagination

    def get_queryset(self):
        queryset = super().get_queryset()
        if not self.request.user.is_superuser:
            queryset = queryset.filter(is_staff=False, is_superuser=False) | queryset.filter(pk=self.request.user.pk)
        return queryset

class UserDetailView(generics.RetrieveAPIView):
    serializer_class = UserDetailSerializer
    permission_classes = [IsAdminUser]

    def get_object(self):
        pk = self.kwargs.get("pk")

        try:
            user = CustomUser.objects.select_related("general_user_info").get(pk=pk)
        except CustomUser.DoesNotExist:
            raise NotFound("User not found.")

        if user.is_staff or user.is_superuser:
            raise PermissionDenied(
                "You are not allowed to access staff or superuser data."
            )

        return user

class LanguagesView(viewsets.ModelViewSet):
    permission_classes = [AllowAny]
    queryset = Languages.objects.all()
    serializer_class = LanguageNameSerializer

class CareerMapView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        job_title = request.data.get('job_title')
        if not job_title:
            return Response({"detail": "job_title parameter is required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            course = Courses.objects.get(job_title__iexact=job_title)
        except Courses.DoesNotExist:
            return Response({"detail": "Job title not found."}, status=status.HTTP_404_NOT_FOUND)

        stages = CareerMap.objects.filter(course=course).order_by('stage_number')
        serializer = CareerMapSerializer(stages, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class UserCountView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"count": CustomUser.objects.count()}, status=status.HTTP_200_OK)
