"""Staff-only account and user-owned record management."""
from django.shortcuts import get_object_or_404
import os
import httpx
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (CustomUser, GeneralUserInfo, Education, Employment,
                     Projects, Certifications, PendingEmailChange)


class AccountSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    can_manage_roles = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = ('id', 'email', 'first_name', 'last_name', 'full_name',
                  'date_joined', 'last_login', 'is_active', 'is_staff',
                  'is_superuser', 'can_manage_roles', 'is_email_verified', 'motivation_grade',
                  'computer_literacy_grade', 'problem_solving_grade')
        read_only_fields = (
            'id', 'full_name', 'date_joined', 'last_login', 'can_manage_roles',
            'is_superuser',
        )

    def get_full_name(self, user):
        return user.get_full_name() or user.email

    def get_can_manage_roles(self, user):
        request = self.context.get('request')
        return bool(
            request
            and request.user.is_superuser
            and request.user != user
            and not user.is_superuser
        )

    def validate_email(self, value):
        value = value.strip().lower()
        if CustomUser.objects.filter(email__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('This email is already in use.')
        return value


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = GeneralUserInfo
        exclude = ('user',)
        read_only_fields = ('id',)


class EducationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Education
        exclude = ('user_id',)
        read_only_fields = ('id',)


class EmploymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Employment
        exclude = ('user_id',)
        read_only_fields = ('id',)


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Projects
        exclude = ('user_id',)
        read_only_fields = ('id',)


class CertificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certifications
        exclude = ('user_id',)
        read_only_fields = ('id',)


class PendingEmailSerializer(serializers.ModelSerializer):
    class Meta:
        model = PendingEmailChange
        exclude = ('user',)
        read_only_fields = ('id', 'created_at')


RECORDS = {
    'profile': (GeneralUserInfo, ProfileSerializer, 'user'),
    'education': (Education, EducationSerializer, 'user_id'),
    'employment': (Employment, EmploymentSerializer, 'user_id'),
    'projects': (Projects, ProjectSerializer, 'user_id'),
    'certifications': (Certifications, CertificationSerializer, 'user_id'),
    'pending-email': (PendingEmailChange, PendingEmailSerializer, 'user'),
}


class LiveAccountsView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        branch = os.getenv('NEON_BRANCH_ID')
        suffix = os.getenv('NEON_FUNCTION_HOST_SUFFIX')
        key = os.getenv('OCTOCV_FUNCTION_KEY')
        realtime_url = os.getenv('NEON_REALTIME_URL')
        if not all((branch, suffix, key, realtime_url)):
            return Response({'detail': 'Live updates are not configured.'}, status=503)
        try:
            response = httpx.post(f'https://{branch}-hello{suffix}/',
                                  headers={'x-octocv-key': key},
                                  json={'user_id': request.user.pk}, timeout=10)
            response.raise_for_status()
            result = Response({'url': realtime_url, 'query': response.json()})
            result['Cache-Control'] = 'no-store'
            return result
        except (httpx.HTTPError, ValueError):
            return Response({'detail': 'Live updates are temporarily unavailable.'}, status=503)


def get_managed_user(request, pk):
    user = get_object_or_404(CustomUser, pk=pk)
    if (user.is_staff or user.is_superuser) and not request.user.is_superuser and user != request.user:
        raise PermissionDenied('Only a superuser may manage other staff accounts.')
    return user


class AccountDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, pk):
        return Response(AccountSerializer(get_managed_user(request, pk), context={'request': request}).data)

    def patch(self, request, pk):
        user = get_managed_user(request, pk)
        if not isinstance(request.data, dict):
            raise ValidationError('Expected an object with account fields.')
        if 'is_superuser' in request.data:
            raise PermissionDenied(
                'Superadmin access cannot be granted or changed from the account dashboard.'
            )
        if 'is_staff' in request.data:
            if not request.user.is_superuser or user == request.user:
                raise PermissionDenied('Only a superadmin may grant or remove administrator access.')
            if user.is_superuser:
                raise PermissionDenied('A superadmin account cannot be changed through delegated role controls.')
        if user == request.user and request.data.get('is_active') is False:
            raise ValidationError({'is_active': 'You cannot deactivate your own account.'})
        serializer = AccountSerializer(user, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        is_staff = values.get('is_staff', user.is_staff)
        is_active = values.get('is_active', user.is_active)
        if user.is_superuser and not is_staff:
            raise ValidationError({'is_staff': 'A superadmin must retain administrator access.'})
        if user.is_superuser and user.is_active and not is_active:
            if CustomUser.objects.filter(is_superuser=True, is_active=True).count() <= 1:
                raise ValidationError('The last active superadmin cannot be deactivated.')
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        user = get_managed_user(request, pk)
        if user == request.user:
            raise ValidationError('You cannot delete your own account.')
        if user.is_superuser and user.is_active and CustomUser.objects.filter(is_superuser=True, is_active=True).count() <= 1:
            raise ValidationError('The last active superuser cannot be deleted.')
        # Django's collector removes user-owned rows and their M2M links, but
        # preserves shared skills and dates that may be used by other users.
        CustomUser.objects.filter(pk=user.pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AccountRecordsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, pk):
        user = get_managed_user(request, pk)
        return Response({kind: serializer(model.objects.filter(**{owner: user}), many=True).data
                         for kind, (model, serializer, owner) in RECORDS.items()})


class AccountRecordView(APIView):
    permission_classes = [IsAdminUser]

    def get_context(self, request, pk, kind):
        user = get_managed_user(request, pk)
        if kind not in RECORDS:
            raise ValidationError('Unknown record type.')
        model, serializer, owner = RECORDS[kind]
        return user, model, serializer, owner

    def post(self, request, pk, kind):
        user, model, serializer_class, owner = self.get_context(request, pk, kind)
        if kind in ('profile', 'pending-email') and model.objects.filter(**{owner: user}).exists():
            raise ValidationError('This account already has this record.')
        serializer = serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(**{owner: user})
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def patch(self, request, pk, kind, record_id):
        user, model, serializer_class, owner = self.get_context(request, pk, kind)
        record = get_object_or_404(model, pk=record_id, **{owner: user})
        serializer = serializer_class(record, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk, kind, record_id):
        user, model, _, owner = self.get_context(request, pk, kind)
        record = get_object_or_404(model, pk=record_id, **{owner: user})
        # QuerySet deletion avoids model-level checks on shared date references;
        # the referenced dates and skills themselves are left intact.
        model.objects.filter(pk=record.pk, **{owner: user}).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
