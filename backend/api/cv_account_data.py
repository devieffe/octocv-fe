"""Read-only CV facts collected from the authenticated user's account records."""


def build_cv_account_data(user):
    info = getattr(user, 'general_user_info', None)
    profile = {
        'full_name': ((info.full_name or '') if info else '') or ' '.join(
            filter(None, (user.first_name, user.last_name))
        ),
        'occupation': (info.occupation or '') if info else '',
        'profile_or_career_objective': (
            (info.profile_or_career_objective or info.new_profile or '')
            if info else ''
        ),
        'email': (info.email if info else '') or user.email,
        'phone': (info.phone or '') if info else '',
        'address': (info.address or '') if info else '',
        'LinkedIn': (info.LinkedIn or '') if info else '',
        'GitHub': (info.GitHub or '') if info else '',
        'personal_website_or_portfolio': (info.personal_website_or_portfolio or '') if info else '',
        'spoken_languages': (
            info.spoken_languages if isinstance(info.spoken_languages, list) else []
        ) if info else [],
    }
    raw_skills = (
        list(info.skills.values_list('skill', flat=True))
        + list(info.new_skills.values_list('skill', flat=True))
    ) if info else []
    unique_skills = {}
    for skill in raw_skills:
        normalized = (skill or '').strip()
        if normalized:
            unique_skills.setdefault(normalized.casefold(), normalized)
    skills = sorted(unique_skills.values(), key=str.casefold)

    employment = [
        {
            'id': item.pk,
            'company': item.company,
            'position': item.position,
            'responsibilities': item.responsibilities or [],
            'location': item.location or '',
            'start_date': item.start_date.date if item.start_date else '',
            'end_date': item.end_date.date if item.end_date else '',
        }
        for item in user.employment.select_related('start_date', 'end_date').order_by('pk')
        if item.company or item.position
    ]
    education = [
        {
            'id': item.pk,
            'institution': item.institution,
            'degree': item.degree,
            'location': item.location or '',
            'graduation_date': item.graduation_date.date if item.graduation_date else '',
        }
        for item in user.education.select_related('graduation_date').order_by('pk')
        if item.institution or item.degree
    ]
    projects = [
        {
            'id': item.pk,
            'title': item.title,
            'description': item.description or '',
            'features': item.features or [],
        }
        for item in user.projects.order_by('pk')
        if item.title
    ]
    certifications = [
        value.strip()
        for value in user.certifications.order_by('pk').values_list('info', flat=True)
        if value and value.strip()
    ]
    languages = profile['spoken_languages']
    all_sections = ('profile', 'experience', 'education', 'skills', 'projects', 'certifications', 'languages')
    available_sections = [
        name for name, available in (
            ('profile', bool(profile['full_name'] or profile['occupation'] or profile['profile_or_career_objective'])),
            ('experience', bool(employment)),
            ('education', bool(education)),
            ('skills', bool(skills)),
            ('projects', bool(projects)),
            ('certifications', bool(certifications)),
            ('languages', bool(languages)),
        ) if available
    ]
    return {
        'source': 'account',
        'profile': profile,
        'skills': skills,
        'employment_history': employment,
        'education': education,
        'projects': projects,
        'certifications': certifications,
        'spoken_languages': languages,
        'available_sections': available_sections,
        'missing_sections': [section for section in all_sections if section not in available_sections],
    }
