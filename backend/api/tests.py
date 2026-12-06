from io import BytesIO
from pathlib import Path
import tempfile
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from docx import Document
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PyPDF2 import PdfReader
from rest_framework.test import APIClient

from .create_pdf_cv import create_cv_pdf
from .create_docx_cv import create_new_cv_docx
from .cv_processing import read_cv_text
from .models import Capabilities, Courses, GeneralUserInfo, Languages, ProjectExamples, Skills


class CVEndpointTests(TestCase):
    CV_TEXT = '''Test Person
Software Developer | test@example.com
+972 50 123 4567
https://www.linkedin.com/in/test-person

SUMMARY
Backend developer who builds reliable web services and enjoys solving product problems.

WORK EXPERIENCE
Backend Developer at Acme
2022 - 2024
- Built APIs used by 20 teams and improved response time by 30%.

SKILLS
Python, Django, SQL

PROJECTS
Portfolio Tracker
Built a dashboard for tracking investment portfolios.
- Implemented account summaries and activity charts.

EDUCATION
BSc Computer Science
Tel Aviv University
2021

CERTIFICATIONS
AWS Cloud Practitioner

LANGUAGES
English, Hebrew
'''

    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            email='student@example.com', password='password123',
            first_name='Student', last_name='Example',
            motivation_grade=1, computer_literacy_grade=1, problem_solving_grade=1,
        )
        self.staff = get_user_model().objects.create_user(
            email='staff@example.com', password='password123', is_staff=True,
        )
        english = Languages.objects.create(
            language='English', language_self_name='English',
            cv_summary='SUMMARY', cv_skills='SKILLS', cv_projects='PROJECTS',
            cv_experience='EXPERIENCE', cv_certifications='CERTIFICATIONS',
            cv_education='EDUCATION', cv_languages='LANGUAGES',
        )
        course = Courses.objects.create(job_title='Developer', course_title='Development')
        course.capabilities.add(Capabilities.objects.create(capability='Build APIs'))
        course.course_skills.add(Skills.objects.create(skill='Python'))
        course.course_projects.add(ProjectExamples.objects.create(
            title='Example project', description='A project', features=['API'], language_id=english,
        ))
        self.extract = patch('api.cv_processing.extract_plain_text_pdf', return_value=(self.CV_TEXT, [])).start()
        self.render = patch('api.cv_processing.create_new_cv_docx', side_effect=self.render_file).start()
        self.pdf_render = patch('api.cv_processing.create_cv_pdf', side_effect=self.render_pdf_file).start()
        self.neon_storage = patch('api.cv_processing.neon_storage_configured', return_value=False).start()
        self.addCleanup(patch.stopall)

    def render_file(self, cv, template, output, **kwargs):
        Path(output).write_bytes(b'generated cv')
        self.addCleanup(Path(output).unlink, missing_ok=True)

    def render_pdf_file(self, cv, output, **kwargs):
        Path(output).write_bytes(b'generated pdf')
        self.addCleanup(Path(output).unlink, missing_ok=True)

    def upload(self, path, **extra):
        return self.client.post(path, {
            'file': SimpleUploadedFile('resume.pdf', b'pdf'),
            'job_title': 'Developer', 'language': 'English', **extra,
        }, format='multipart')

    def test_student_cv_is_generated_and_profile_is_saved(self):
        self.client.force_authenticate(self.user)
        response = self.upload('/api/upload-cv/', template_id='modern')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['template_id'], 'modern')
        self.assertEqual(GeneralUserInfo.objects.get(user=self.user).full_name, 'Test Person')
        self.assertTrue(response.data['profile_saved'])
        self.assertEqual(self.render.call_args.kwargs['template_id'], 'modern')
        self.assertEqual(self.render.call_args.args[0]['projects'][0]['title'], 'Portfolio Tracker')
        self.assertNotIn('Example project', [item['title'] for item in self.render.call_args.args[0]['projects']])
        self.assertEqual(response.data['format'], 'docx')
        download_path = '/' + response.data['url'].split('/', 3)[-1]
        downloaded = self.client.get(download_path)
        self.assertEqual(b''.join(downloaded.streaming_content), b'generated cv')

    def test_staff_cv_uses_the_same_pipeline_without_saving_a_profile(self):
        self.client.force_authenticate(self.staff)
        response = self.upload('/admin/upload-cv-by-staff/')

        self.assertEqual(response.status_code, 201)
        self.assertNotIn('template_id', response.data)
        self.assertIsNone(self.render.call_args.kwargs['template_id'])
        self.assertFalse(GeneralUserInfo.objects.filter(user=self.staff).exists())
        self.assertEqual(response.data['format'], 'docx')

    def test_staff_endpoint_rejects_non_staff(self):
        self.client.force_authenticate(self.user)
        response = self.upload('/admin/upload-cv-by-staff/')
        self.assertEqual(response.status_code, 403)

    def test_missing_and_invalid_uploads_are_rejected(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post('/admin/upload-cv-by-staff/', {}, format='multipart')
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['error'], 'No file uploaded.')

        self.client.force_authenticate(self.user)
        response = self.upload('/api/upload-cv/', template_id='unknown')
        self.assertEqual(response.status_code, 400)

    def test_guest_preview_uses_the_same_extraction(self):
        response = self.upload('/api/preview-cv-check/')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['valid'])
        self.assertEqual(response.data['cv']['personal']['full_name'], 'Test Person')
        self.assertIn('Skills', response.data['sections_found'])
        self.assertEqual(response.data['cv']['projects'][0]['title'], 'Portfolio Tracker')
        self.extract.assert_called_once()

    def test_sparse_cv_gets_evidence_based_improvement_suggestions(self):
        result = read_cv_text('Sam Example\nsam@example.com\nSkills\nPython')

        self.assertEqual(result['cv']['personal']['full_name'], 'Sam Example')
        self.assertTrue(any('professional summary' in item for item in result['improvements']))
        self.assertTrue(any('work experience' in item for item in result['improvements']))

    def test_docx_upload_is_read_locally(self):
        document = Document()
        document.add_paragraph('Sam Example')
        document.add_paragraph('sam@example.com')
        document.add_paragraph('SKILLS')
        document.add_paragraph('Python, Django')
        contents = BytesIO()
        document.save(contents)

        response = self.client.post('/api/preview-cv-check/', {
            'file': SimpleUploadedFile('resume.docx', contents.getvalue()),
        }, format='multipart')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['cv']['personal']['full_name'], 'Sam Example')
        self.assertEqual(response.data['cv']['skills'], ['Python', 'Django'])

    def test_pdf_output_uses_the_same_local_reader_and_builder_pipeline(self):
        self.client.force_authenticate(self.user)
        response = self.upload('/api/upload-cv/', template_id='modern', format='pdf')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['format'], 'pdf')
        self.pdf_render.assert_called_once()
        self.assertEqual(self.render.call_args.kwargs['template_id'], 'modern')

    def test_real_student_and_staff_templates_produce_docx(self):
        with patch('api.cv_processing.create_new_cv_docx', wraps=create_new_cv_docx) as render:
            for user, path in ((self.user, '/api/upload-cv/'), (self.staff, '/admin/upload-cv-by-staff/')):
                with self.subTest(path=path):
                    self.client.force_authenticate(user)
                    response = self.upload(path)
                    self.assertEqual(response.status_code, 201)
                    output_path = Path(render.call_args.args[2])
                    self.addCleanup(output_path.unlink, missing_ok=True)
                    document = Document(BytesIO(output_path.read_bytes()))
                    text = '\n'.join(p.text for p in document.paragraphs)
                    text += '\n' + '\n'.join(cell.text for table in document.tables for row in table.rows for cell in row.cells)
                    self.assertIn('Test Person', text)

    def test_real_pdf_renderer_produces_selectable_text(self):
        parsed = read_cv_text(self.CV_TEXT)['cv']
        parsed.update({
            'position': 'Developer', 'cv_summary': 'SUMMARY', 'cv_skills': 'SKILLS',
            'cv_projects': 'PROJECTS', 'cv_experience': 'EXPERIENCE',
            'cv_certifications': 'CERTIFICATIONS', 'cv_education': 'EDUCATION',
            'cv_languages': 'LANGUAGES',
        })
        with tempfile.NamedTemporaryFile(suffix='.docx', delete=False) as source:
            docx_path = Path(source.name)
        with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as generated:
            output_path = Path(generated.name)
        self.addCleanup(docx_path.unlink, missing_ok=True)
        self.addCleanup(output_path.unlink, missing_ok=True)
        create_new_cv_docx(parsed, None, str(docx_path), template_id='modern')
        create_cv_pdf(str(docx_path), str(output_path))
        pdf = PdfReader(BytesIO(output_path.read_bytes()))
        text = '\n'.join(page.extract_text() or '' for page in pdf.pages)

        self.assertIn('Test Person', text)
        self.assertIn('Portfolio Tracker', text)


@override_settings(
    MOTIVATION_WEIGHTS=str([1] * 20),
    LITERACY_CORRECT_ANSWERS=str(['B', 'C', 'C', 'B', 'D', 'B', 'B', 'A', 'C', 'C']),
    LOGIC_CORRECT_ANSWERS=str(['B', 'B', 'B', 'B', 'A', 'A', 'B', 'C', 'C', 'C']),
)
class AssessmentEndpointTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(email='quiz@example.com', password='password123')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_assessments_save_their_own_grades_and_cannot_be_repeated(self):
        assessments = (
            ('/api/submit-motivation-test/', [2] * 20, 'motivation_grade', 2),
            ('/api/submit-literacy-test/', ['B', 'C', 'C', 'B', 'D', 'B', 'B', 'A', 'C', 'C'], 'computer_literacy_grade', 5),
            ('/api/submit-logic-test/', ['A'] * 10, 'problem_solving_grade', 1),
        )
        for path, responses, field, grade in assessments:
            with self.subTest(path=path):
                self.assertEqual(self.client.post(path, {'responses': responses}, format='json').status_code, 200)
                self.user.refresh_from_db()
                self.assertEqual(getattr(self.user, field), grade)
                self.assertEqual(self.client.post(path, {'responses': responses}, format='json').status_code, 403)

    def test_invalid_assessment_answers_are_rejected(self):
        for path, responses in (
            ('/api/submit-motivation-test/', [-1] * 20),
            ('/api/submit-literacy-test/', ['X'] * 10),
            ('/api/submit-logic-test/', ['A']),
        ):
            with self.subTest(path=path):
                self.assertEqual(self.client.post(path, {'responses': responses}, format='json').status_code, 400)


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class AuthenticationEndpointTests(TestCase):
    def test_registration_verification_login_and_refresh(self):
        client = APIClient()
        response = client.post('/api/register/', {
            'email': 'Person@example.com', 'password': 'password123',
            'first_name': 'Test', 'last_name': 'Person',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data['email_sent'])
        self.assertEqual(len(mail.outbox), 1)

        verification_url = mail.outbox[0].body.split()[-1]
        token = parse_qs(urlparse(verification_url).query)['token'][0]
        self.assertEqual(client.get('/api/verify-email/', {'token': token}).status_code, 200)
        login = client.post('/api/login/', {'email': 'PERSON@example.com', 'password': 'password123'}, format='json')
        self.assertEqual(login.status_code, 200)
        refresh = client.post('/api/token/refresh/', {'refresh': login.data['refresh']}, format='json')
        self.assertEqual(refresh.status_code, 200)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {refresh.data['access']}")
        self.assertEqual(client.get('/api/profile/show/').data['user_info']['email'], 'person@example.com')
