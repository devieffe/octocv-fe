"""Local CV reader, completeness checker, and document-generation pipeline."""

import copy
import logging
import os
import re
import tempfile
from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.db import transaction
from django.urls import reverse
from django.utils.text import get_valid_filename
from rest_framework import status
from rest_framework.response import Response

from .create_docx_cv import create_new_cv_docx
from .create_pdf_cv import create_cv_pdf
from .cv_templates import CV_TEMPLATE_IDS
from .extract_doc import extract_text_doc
from .extract_pdf import extract_plain_text_pdf
from .cv_account_data import build_cv_account_data
from .models import Courses, Languages
from .neon_storage import neon_storage_configured, upload_cv_to_neon
from .serializers import CVSerializer

logger = logging.getLogger(__name__)
MAX_UPLOAD_SIZE = 5 * 1024 * 1024


def _signed_download_url(filename):
    from django.core.signing import TimestampSigner
    from urllib.parse import quote

    token = quote(TimestampSigner(salt='cv-download').sign(filename), safe='')
    return settings.SERVER_URL.rstrip('/') + reverse('download_cv', kwargs={'filename': filename}) + f'?token={token}'
MAX_CV_TEXT_LENGTH = 50000
CV_EXTENSIONS = {'.pdf', '.doc', '.docx'}
AI_CV_ENABLED = False
HEADER_FIELDS = (
    'cv_summary', 'cv_skills', 'cv_projects', 'cv_experience',
    'cv_certifications', 'cv_education', 'cv_languages',
)

_SECTION_ALIASES = {
    'summary': {'summary', 'professional summary', 'profile', 'professional profile', 'about me', 'objective', 'career objective'},
    'experience': {'experience', 'work experience', 'professional experience', 'employment', 'employment history', 'work history'},
    'projects': {'projects', 'personal projects', 'selected projects', 'portfolio'},
    'education': {'education', 'academic background', 'training', 'education and training'},
    'skills': {'skills', 'technical skills', 'core skills', 'key skills', 'competencies', 'technologies'},
    'certifications': {'certifications', 'certificates', 'licenses', 'licences'},
    'languages': {'languages', 'spoken languages'},
}
_EMAIL_RE = re.compile(r'\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b', re.I)
_URL_RE = re.compile(r'(?:(?:https?://)?(?:www\.)?)[a-z0-9.-]+\.[a-z]{2,}(?:/[^\s,;]*)?', re.I)
_PHONE_RE = re.compile(r'(?<!\w)(?:\+?\d[\d\s().-]{7,}\d)(?!\w)')
_DATE_RE = re.compile(r'\b(?:19|20)\d{2}\b|\b(?:present|current)\b', re.I)
_BULLET_RE = re.compile(r'^\s*(?:[•●▪◦‣*\-–—]+)\s*')


class CVInputError(Exception):
    """An upload or its extracted CV text is not suitable for processing."""


def extract_uploaded_cv(uploaded_file):
    if not uploaded_file:
        raise CVInputError('No file uploaded.')
    if uploaded_file.size > MAX_UPLOAD_SIZE:
        raise CVInputError('File is too large (maximum 5 MB).')
    suffix = Path(uploaded_file.name).suffix.lower()
    if suffix not in CV_EXTENSIONS:
        raise CVInputError('Unsupported file format. Upload a PDF, DOC, or DOCX file.')

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
            temp_path = temp_file.name
            for chunk in uploaded_file.chunks():
                temp_file.write(chunk)
        extractor = extract_plain_text_pdf if suffix == '.pdf' else extract_text_doc
        return extractor(temp_path)
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


def _normal_heading(line):
    value = re.sub(r'^\s*\d+[.)]?\s*', '', line.strip().rstrip(':'))
    return re.sub(r'[^a-z0-9 ]+', ' ', value.lower()).strip()


def _split_sections(text):
    sections = {'header': []}
    current = 'header'
    aliases = {alias: key for key, values in _SECTION_ALIASES.items() for alias in values}
    for raw_line in text.replace('\r', '').split('\n'):
        line = raw_line.strip()
        heading = aliases.get(_normal_heading(line)) if line else None
        if heading:
            current = heading
            sections.setdefault(current, [])
            continue
        sections.setdefault(current, []).append(line)
    return sections


def _clean_value(value):
    return re.sub(r'\s+', ' ', str(value or '')).strip()


def _section_text(lines):
    return '\n'.join(_clean_value(line) for line in lines if _clean_value(line))


def _split_items(lines):
    items = []
    for line in lines:
        line = _BULLET_RE.sub('', line).strip()
        if not line:
            continue
        parts = re.split(r'\s*(?:,|;|\||•|·)\s*', line)
        items.extend(_clean_value(part) for part in parts if _clean_value(part))
    return list(dict.fromkeys(items))


def _entry_blocks(lines):
    blocks, current = [], []
    for line in lines:
        if not line.strip():
            if current:
                blocks.append(current)
                current = []
            continue
        current.append(line.strip())
    if current:
        blocks.append(current)
    return blocks


def _parse_experience(lines):
    entries = []
    for block in _entry_blocks(lines):
        non_bullets = [_BULLET_RE.sub('', line).strip() for line in block if _clean_value(_BULLET_RE.sub('', line))]
        if not non_bullets:
            continue
        first = non_bullets[0]
        years = _DATE_RE.findall(' '.join(block))
        title = _DATE_RE.sub('', first)
        title = re.sub(r'\s*[-–—|,]+\s*$', '', title).strip()
        position, company = title, ''
        match = re.match(r'(.+?)\s+at\s+(.+)$', title, re.I)
        if match:
            position, company = match.group(1).strip(), match.group(2).strip()
        responsibilities = []
        for line in block[1:]:
            value = _BULLET_RE.sub('', line).strip()
            if value and not (_DATE_RE.search(value) and len(value) < 40):
                responsibilities.append(value)
        entries.append({
            'position': position,
            'company': company,
            'location': '',
            'start_date': years[0] if years else '',
            'end_date': years[-1] if len(years) > 1 else '',
            'responsibilities': responsibilities,
        })
    return entries


def _parse_projects(lines):
    projects = []
    for block in _entry_blocks(lines):
        values = [_BULLET_RE.sub('', line).strip() for line in block if _clean_value(_BULLET_RE.sub('', line))]
        if not values:
            continue
        features = [_BULLET_RE.sub('', line).strip() for line in block[1:] if _BULLET_RE.match(line)]
        description = [line for line in values[1:] if line not in features]
        projects.append({
            'title': values[0],
            'description': ' '.join(description),
            'features': features,
        })
    return projects


def _parse_education(lines):
    entries = []
    for block in _entry_blocks(lines):
        values = [_BULLET_RE.sub('', line).strip() for line in block if _clean_value(_BULLET_RE.sub('', line))]
        if not values:
            continue
        years = _DATE_RE.findall(' '.join(values))
        entries.append({
            'institution': values[0],
            'degree': ' | '.join(values[1:]),
            'location': '',
            'graduation_date': years[-1] if years else '',
        })
    return entries


def _find_links(text, links):
    candidates = list(links or []) + _URL_RE.findall(text)
    normalized = []
    for value in candidates:
        url = _clean_value(value).rstrip('.,;)')
        if url and not url.lower().startswith(('http://', 'https://')):
            url = 'https://' + url
        if url and url not in normalized:
            normalized.append(url)
    linkedin = next((url for url in normalized if 'linkedin.com' in url.lower()), '')
    github = next((url for url in normalized if 'github.com' in url.lower()), '')
    website = next((url for url in normalized if url not in {linkedin, github}), '')
    return linkedin, github, website


def _build_improvements(cv, text, word_count):
    personal = cv['personal']
    suggestions = []
    if not personal['full_name']:
        suggestions.append('Add your full name at the top of the CV.')
    if not personal['email'] and not personal['phone']:
        suggestions.append('Add a professional email address or phone number so employers can reach you.')
    if not personal['profile_or_career_objective']:
        suggestions.append('Add a short professional summary describing your focus and relevant strengths.')
    if not cv['employment_history']:
        suggestions.append('Add relevant work experience, internships, volunteering, or practical training.')
    elif not re.search(r'\b\d+(?:\.\d+)?\s*(?:%|\b(?:users?|clients?|projects?|hours?|days?|weeks?|months?|years?|teams?|tickets?|requests?)\b)|[$€£]\s*\d+', text, re.I):
        suggestions.append('Where accurate, include measurable outcomes in your experience (for example, scale, time saved, or results).')
    if not cv['skills']:
        suggestions.append('List the technical and professional skills you can demonstrate.')
    if not cv['projects']:
        suggestions.append('Add one or two relevant projects with your role, tools used, and outcomes.')
    if not cv['education']:
        suggestions.append('Include relevant education, courses, or professional training.')
    if not cv['certifications']:
        suggestions.append('Add relevant certifications or licenses, if you have them.')
    if not personal['LinkedIn'] and not personal['GitHub'] and not personal['personal_website_or_portfolio']:
        suggestions.append('Consider adding a LinkedIn, GitHub, or portfolio link if it supports your target role.')
    if word_count < 100:
        suggestions.append('The extracted CV is brief. Add more detail to the sections that reflect your actual experience and skills.')
    return suggestions


def read_cv_text(text, links=None):
    """Extract only explicit CV facts and return practical, non-generative feedback."""
    text = (text or '').strip()
    if not text:
        raise CVInputError('No selectable text was found. If this is a scanned PDF, upload a text-based PDF or DOCX.')
    if len(text) > MAX_CV_TEXT_LENGTH:
        raise CVInputError('The extracted CV is too long to process (maximum 50,000 characters).')

    sections = _split_sections(text)
    all_text = '\n'.join([text] + list(links or []))
    emails = _EMAIL_RE.findall(all_text)
    phones = _PHONE_RE.findall('\n'.join(sections.get('header', [])))
    linkedin, github, website = _find_links(all_text, links)

    header_values = []
    for line in sections.get('header', []):
        value = _BULLET_RE.sub('', line).strip()
        value = _EMAIL_RE.sub('', value)
        value = _PHONE_RE.sub('', value)
        value = _URL_RE.sub('', value)
        value = re.sub(r'[|•·,;]+', ' ', value)
        value = _clean_value(value)
        if not value:
            continue
        if _normal_heading(value) in {'resume', 'curriculum vitae', 'cv', 'contact'}:
            continue
        header_values.append(value)

    summary = _section_text(sections.get('summary', []))
    full_name = header_values[0] if header_values else ''
    occupation = header_values[1] if len(header_values) > 1 else ''
    cv = {
        'personal': {
            'full_name': full_name,
            'occupation': occupation,
            'profile_or_career_objective': summary,
            'address': '',
            'phone': _clean_value(phones[0]) if phones else '',
            'email': _clean_value(emails[0]) if emails else '',
            'LinkedIn': linkedin,
            'GitHub': github,
            'personal_website_or_portfolio': website,
        },
        'employment_history': _parse_experience(sections.get('experience', [])),
        'projects': _parse_projects(sections.get('projects', [])),
        'education': _parse_education(sections.get('education', [])),
        'certifications': _split_items(sections.get('certifications', [])),
        'skills': _split_items(sections.get('skills', [])),
        'spoken_languages': _split_items(sections.get('languages', [])),
    }
    cv['new_profile'] = summary
    cv['new_skills'] = list(cv['skills'])

    section_labels = {
        'summary': 'Summary', 'experience': 'Experience', 'projects': 'Projects',
        'education': 'Education', 'skills': 'Skills', 'certifications': 'Certifications',
        'languages': 'Languages',
    }
    sections_found = [section_labels[key] for key in section_labels if _section_text(sections.get(key, []))]
    word_count = len(text.split())
    return {
        'cv': cv,
        'word_count': word_count,
        'char_count': len(text),
        'sections_found': sections_found,
        'improvements': _build_improvements(cv, text, word_count),
    }


def save_optional_photo(photo):
    if not photo:
        return None
    if photo.size > MAX_UPLOAD_SIZE:
        raise CVInputError('Photo file is too large (maximum 5 MB).')
    suffix = Path(photo.name).suffix.lower()
    if suffix not in {'.png', '.jpg', '.jpeg'}:
        raise CVInputError('Invalid photo format. Only PNG and JPG/JPEG are allowed.')
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
            temp_path = temp_file.name
            for chunk in photo.chunks():
                temp_file.write(chunk)
        return temp_path
    except Exception:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
        raise


def analyze_uploaded_cv(uploaded_file):
    text, links = extract_uploaded_cv(uploaded_file)
    return read_cv_text(text, links)


def generate_cv(request, *, staff=False):
    """Read an uploaded CV locally and render the same extracted facts as DOCX or PDF."""
    photo_path = None
    try:
        engine = str(request.data.get('engine', 'native')).strip().lower()
        if engine not in {'native', 'ai'}:
            raise CVInputError('Choose a supported CV engine.')
        if engine == 'ai' and not AI_CV_ENABLED:
            return Response(
                {
                    'code': 'cv_ai_inactive',
                    'error': 'Luna AI CV generation is inactive for now. Choose the Native engine.',
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        template_id = None if staff else request.data.get('template_id', 'modern')
        if template_id is not None and template_id not in CV_TEMPLATE_IDS:
            raise CVInputError('Choose a supported resume template.')
        output_format = str(request.data.get('format', 'docx')).strip().lower()
        if output_format not in {'docx', 'pdf'}:
            raise CVInputError('Choose PDF or DOCX as the download format.')

        analysis = analyze_uploaded_cv(request.FILES.get('file'))
        cv = analysis['cv']
        job = request.data.get('job_title')
        language = request.data.get('language')
        headers = Languages.objects.filter(language=language).first() or Languages.objects.filter(language='English').first()
        if not headers:
            return Response({'error': 'No CV language is configured.'}, status=status.HTTP_404_NOT_FOUND)
        course = Courses.objects.filter(job_title=job).first()
        if not course:
            return Response({'error': 'Career path not found' if staff else 'Career path not chosen'}, status=status.HTTP_404_NOT_FOUND)

        cv['position'] = job
        if not cv['personal']['full_name'] and not staff:
            cv['personal']['full_name'] = ' '.join(filter(None, (request.user.first_name, request.user.last_name)))
        if not cv['personal']['email'] and not staff:
            cv['personal']['email'] = request.user.email
        cv['new_profile'] = cv['personal'].get('profile_or_career_objective', '')
        cv['new_skills'] = list(cv.get('skills') or [])
        profile_data = copy.deepcopy(cv)
        profile_data['employment_history'] = [
            item for item in profile_data['employment_history']
            if item.get('position') and item.get('company')
        ]
        profile_data['education'] = [
            item for item in profile_data['education']
            if item.get('institution') and item.get('degree')
        ]
        cv.update({field: getattr(headers, field) for field in HEADER_FIELDS})

        extension = output_format
        safe_name = get_valid_filename(cv['personal']['full_name'] or 'Resume')
        filename = f'{safe_name}_OctoCV_{uuid4().hex[:12]}.{extension}'
        output_path = os.path.join(tempfile.gettempdir(), filename)
        photo_path = save_optional_photo(request.FILES.get('photo'))
        try:
            template = Path(settings.BASE_DIR) / 'data' / os.getenv('TEMPLATE_DOCX', 'CV_Template_Multilanguage.docx')
            if output_format == 'pdf':
                source_docx = f'{output_path}.source.docx'
                try:
                    create_new_cv_docx(cv, template, source_docx, photo_path=photo_path, template_id=template_id)
                    create_cv_pdf(source_docx, output_path)
                finally:
                    if os.path.exists(source_docx):
                        os.remove(source_docx)
            else:
                create_new_cv_docx(cv, template, output_path, photo_path=photo_path, template_id=template_id)
        finally:
            if photo_path and os.path.exists(photo_path):
                os.remove(photo_path)

        download_url = None
        owner = 'staff' if staff else request.user.id
        object_path = f'generated/{owner}/{filename}'
        if neon_storage_configured():
            download_url = upload_cv_to_neon(output_path, object_path)
        if not download_url:
            download_url = _signed_download_url(filename)

        profile_saved = True
        if not staff and profile_data['personal'].get('full_name') and profile_data['personal'].get('email'):
            try:
                with transaction.atomic():
                    serializer = CVSerializer(
                        data=profile_data,
                        context={'request': request, 'preserve_existing_cv_data': True},
                    )
                    serializer.is_valid(raise_exception=True)
                    serializer.save()
            except Exception:
                profile_saved = False
                logger.exception('Could not save CV profile')
        elif not staff:
            profile_saved = False

        result = {
            'message': 'Your CV is ready.',
            'url': download_url,
            'format': output_format,
            'engine': 'native',
            'improvements': analysis['improvements'],
            'sections_found': analysis['sections_found'],
            'profile_saved': profile_saved if not staff else None,
        }
        if not staff:
            result['template_id'] = template_id
        return Response(result, status=status.HTTP_201_CREATED)
    except CVInputError as exc:
        return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except Exception:
        logger.exception('Local CV generation failed')
        return Response({'error': 'Could not create the CV file. Please check the upload and try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def _safe_local_rewrite(source, candidate):
    """Keep the source wording when a local model changes explicit factual anchors."""
    source = str(source or '').strip()
    candidate = str(candidate or '').strip()
    if not source or not candidate or len(candidate) > max(400, len(source) * 3):
        return source

    number_pattern = r'(?<!\w)\d+(?:[.,]\d+)*%?(?!\w)'
    source_numbers = re.findall(number_pattern, source)
    candidate_numbers = re.findall(number_pattern, candidate)
    if sorted(source_numbers) != sorted(candidate_numbers):
        return source

    for pattern in (_EMAIL_RE, _URL_RE):
        for value in pattern.findall(source):
            if value.casefold() not in candidate.casefold():
                return source
        if any(value.casefold() not in source.casefold() for value in pattern.findall(candidate)):
            return source

    source_acronyms = {value.casefold() for value in re.findall(r'\b[A-Z]{2,}\b', source)}
    candidate_acronyms = {value.casefold() for value in re.findall(r'\b[A-Z]{2,}\b', candidate)}
    if not source_acronyms.issubset(candidate_acronyms) or candidate_acronyms - source_acronyms:
        return source
    return candidate


def _text_list(value):
    if isinstance(value, str):
        return [value.strip()] if value.strip() else []
    if not isinstance(value, list):
        return []
    return [item.strip() for item in value if isinstance(item, str) and item.strip()]


def generate_account_cv(request):
    """Render account CV data with browser-local rewrites and the selected template."""
    try:
        if str(request.data.get('engine', 'local')).strip().lower() != 'local':
            raise CVInputError('Choose the Local AI engine for account-based generation.')

        template_id = str(request.data.get('template_id', 'modern')).strip()
        if template_id not in CV_TEMPLATE_IDS:
            raise CVInputError('Choose a supported resume template.')
        output_format = str(request.data.get('format', 'docx')).strip().lower()
        if output_format not in {'docx', 'pdf'}:
            raise CVInputError('Choose PDF or DOCX as the download format.')

        job = str(request.data.get('job_title', '')).strip()
        course = Courses.objects.filter(job_title=job).first()
        if not course:
            raise CVInputError('Choose a valid career path.')
        language = str(request.data.get('language', '')).strip()
        headers = Languages.objects.filter(language=language).first() or Languages.objects.filter(language='English').first()
        if not headers:
            return Response({'error': 'No CV language is configured.'}, status=status.HTTP_404_NOT_FOUND)

        account = build_cv_account_data(request.user)
        profile = copy.deepcopy(account['profile'])
        profile['full_name'] = profile.get('full_name') or request.user.email
        profile['email'] = profile.get('email') or request.user.email
        experience = copy.deepcopy(account['employment_history'])
        projects = copy.deepcopy(account['projects'])
        rewrites = request.data.get('rewrites') or {}
        if not isinstance(rewrites, dict):
            raise CVInputError('Local CV edits must use the expected structured format.')

        profile['profile_or_career_objective'] = _safe_local_rewrite(
            profile.get('profile_or_career_objective'), rewrites.get('summary')
        )
        experience_rewrites = {
            str(item.get('id')): item
            for item in rewrites.get('employment_history', [])
            if isinstance(item, dict) and item.get('id') is not None
        } if isinstance(rewrites.get('employment_history', []), list) else {}
        for item in experience:
            rewrite = experience_rewrites.get(str(item['id']))
            if not rewrite:
                continue
            original = _text_list(item.get('responsibilities'))
            proposed = rewrite.get('responsibilities')
            if isinstance(proposed, list) and len(proposed) == len(original):
                item['responsibilities'] = [
                    _safe_local_rewrite(source, result)
                    for source, result in zip(original, proposed)
                ]

        project_rewrites = {
            str(item.get('id')): item
            for item in rewrites.get('projects', [])
            if isinstance(item, dict) and item.get('id') is not None
        } if isinstance(rewrites.get('projects', []), list) else {}
        for item in projects:
            rewrite = project_rewrites.get(str(item['id']))
            if rewrite:
                item['description'] = _safe_local_rewrite(
                    item.get('description'), rewrite.get('description')
                )

        cv = {
            'personal': profile,
            'employment_history': [
                {key: value for key, value in item.items() if key != 'id'}
                for item in experience
            ],
            'projects': [
                {key: value for key, value in item.items() if key != 'id'}
                for item in projects
            ],
            'education': [
                {key: value for key, value in item.items() if key != 'id'}
                for item in account['education']
            ],
            'certifications': account['certifications'],
            'skills': account['skills'],
            'spoken_languages': account['spoken_languages'],
            'new_profile': profile.get('profile_or_career_objective') or '',
            'new_skills': list(account['skills']),
            'position': job,
        }
        cv.update({field: getattr(headers, field) for field in HEADER_FIELDS})

        source_parts = [value for value in profile.values() if isinstance(value, str)]
        source_parts.extend(account['skills'] + account['certifications'] + account['spoken_languages'])
        for item in cv['employment_history'] + cv['projects'] + cv['education']:
            for value in item.values():
                source_parts.extend(_text_list(value) if isinstance(value, list) else [str(value or '')])
        source_text = ' '.join(source_parts)
        word_count = len(source_text.split())
        if word_count == 0:
            raise CVInputError('Add profile or career details to your account before creating a CV.')

        safe_name = get_valid_filename(profile.get('full_name') or 'Resume')
        filename = f'{safe_name}_OctoCV_{uuid4().hex[:12]}.{output_format}'
        output_path = os.path.join(tempfile.gettempdir(), filename)
        template = Path(settings.BASE_DIR) / 'data' / os.getenv('TEMPLATE_DOCX', 'CV_Template_Multilanguage.docx')
        if output_format == 'pdf':
            source_docx = f'{output_path}.source.docx'
            try:
                create_new_cv_docx(cv, template, source_docx, template_id=template_id)
                create_cv_pdf(source_docx, output_path)
            finally:
                if os.path.exists(source_docx):
                    os.remove(source_docx)
        else:
            create_new_cv_docx(cv, template, output_path, template_id=template_id)

        owner = request.user.id
        object_path = f'generated/{owner}/{filename}'
        download_url = upload_cv_to_neon(output_path, object_path) if neon_storage_configured() else None
        if not download_url:
            download_url = _signed_download_url(filename)

        sections = [
            label for key, label in (
                ('profile_or_career_objective', 'Summary'),
                ('employment_history', 'Experience'),
                ('projects', 'Projects'),
                ('education', 'Education'),
                ('skills', 'Skills'),
                ('certifications', 'Certifications'),
                ('spoken_languages', 'Languages'),
            ) if cv.get(key) if key != 'profile_or_career_objective'
        ]
        if profile.get('profile_or_career_objective'):
            sections.insert(0, 'Summary')
        improvements = _build_improvements(cv, source_text, word_count)
        return Response({
            'message': 'Your local AI CV is ready.',
            'url': download_url,
            'format': output_format,
            'engine': 'local',
            'template_id': template_id,
            'sections_found': sections,
            'improvements': improvements,
        }, status=status.HTTP_201_CREATED)
    except CVInputError as exc:
        return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except Exception:
        logger.exception('Local AI CV generation failed')
        return Response({'error': 'Could not create the CV file from your saved account data.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
