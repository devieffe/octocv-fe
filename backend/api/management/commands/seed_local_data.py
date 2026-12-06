from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from api.models import (
    Capabilities,
    CareerMap,
    Courses,
    Languages,
    ProjectExamples,
    Skills,
)


class Command(BaseCommand):
    help = "Seed local development data (languages, courses, career maps, and demo users)."

    @transaction.atomic
    def handle(self, *args, **options):
        english, _ = Languages.objects.get_or_create(
            language="English",
            defaults={
                "language_self_name": "English",
                "cv_summary": "SUMMARY",
                "cv_skills": "SKILLS",
                "cv_projects": "PROJECTS",
                "cv_experience": "EXPERIENCE",
                "cv_certifications": "CERTIFICATIONS",
                "cv_education": "EDUCATION",
                "cv_languages": "LANGUAGES",
            },
        )
        Languages.objects.get_or_create(
            language="French",
            defaults={
                "language_self_name": "Français",
                "cv_summary": "PROFIL",
                "cv_skills": "COMPÉTENCES",
                "cv_projects": "PROJETS",
                "cv_experience": "EXPÉRIENCE",
                "cv_certifications": "CERTIFICATIONS",
                "cv_education": "FORMATION",
                "cv_languages": "LANGUES",
            },
        )

        courses_spec = [
            {
                "job_title": "Full Stack Developer",
                "course_title": "Full Stack Web Development Bootcamp",
                "skills": ["JavaScript", "React", "Python", "Django", "PostgreSQL", "Docker"],
                "capabilities": [
                    "Build responsive single-page applications",
                    "Design RESTful APIs and relational schemas",
                    "Deploy containerized full-stack services",
                ],
                "projects": [
                    {
                        "title": "TaskFlow Collaboration App",
                        "description": "Real-time team kanban board with role-based permissions.",
                        "features": ["JWT authentication", "Drag-and-drop boards", "REST API"],
                    },
                    {
                        "title": "OctoShop E-Commerce",
                        "description": "Full-stack storefront with cart, checkout, and order tracking.",
                        "features": ["Product search & filters", "Stripe-ready checkout", "Admin dashboard"],
                    },
                    {
                        "title": "DevMetrics Dashboard",
                        "description": "Analytics portal aggregating repository and CI metrics.",
                        "features": ["Interactive charts", "Scheduled sync", "CSV export"],
                    },
                ],
                "stages": [
                    (1, "Junior Full Stack Developer", 0, 2, "Ship production features across frontend and API", ["HTML", "CSS", "JavaScript", "React", "Django"]),
                    (2, "Middle Full Stack Developer", 2, 5, "Own end-to-end services and database performance", ["TypeScript", "PostgreSQL", "Docker", "Testing"]),
                    (3, "Senior Full Stack Developer", 5, 10, "Architect scalable systems and mentor engineers", ["System Design", "CI/CD", "Security", "Mentoring"]),
                ],
            },
            {
                "job_title": "Data Analyst",
                "course_title": "Data Analytics & BI Bootcamp",
                "skills": ["SQL", "Python", "Pandas", "Excel", "Tableau", "Power BI"],
                "capabilities": [
                    "Clean and transform multi-source datasets",
                    "Build executive KPI dashboards",
                    "Communicate actionable business insights",
                ],
                "projects": [
                    {
                        "title": "SaaS Churn & Retention Analysis",
                        "description": "Cohort analysis identifying key drivers of customer churn.",
                        "features": ["SQL cohort queries", "Python visualizations", "Executive summary"],
                    },
                    {
                        "title": "Retail Sales Forecasting",
                        "description": "Time-series revenue dashboard across regional stores.",
                        "features": ["Seasonal decomposition", "Interactive filters", "Automated reporting"],
                    },
                    {
                        "title": "Marketing Funnel Attribution",
                        "description": "Multi-touch attribution model for paid and organic channels.",
                        "features": ["CAC/LTV modeling", "Channel ROI breakdown", "KPI alerts"],
                    },
                ],
                "stages": [
                    (1, "Junior Data Analyst", 0, 2, "Write reliable SQL queries and maintain dashboards", ["Excel", "SQL", "Data Cleaning"]),
                    (2, "Middle Data Analyst", 2, 5, "Design self-serve analytics and experimentation", ["Python", "Pandas", "A/B Testing", "BI"]),
                    (3, "Senior Data Analyst", 5, 10, "Drive data strategy and mentor analysts", ["Data Modeling", "Forecasting", "Stakeholder Leadership"]),
                ],
            },
        ]

        for spec in courses_spec:
            course, _ = Courses.objects.get_or_create(
                job_title=spec["job_title"],
                defaults={"course_title": spec["course_title"]},
            )
            skill_objs = [Skills.objects.get_or_create(skill=s)[0] for s in spec["skills"]]
            cap_objs = [Capabilities.objects.get_or_create(capability=c)[0] for c in spec["capabilities"]]
            proj_objs = [
                ProjectExamples.objects.get_or_create(
                    title=p["title"],
                    language_id=english,
                    defaults={"description": p["description"], "features": p["features"]},
                )[0]
                for p in spec["projects"]
            ]
            course.course_skills.set(skill_objs)
            course.capabilities.set(cap_objs)
            course.course_projects.set(proj_objs)

            for stage_num, title, y_from, y_to, goal, st_skills in spec["stages"]:
                CareerMap.objects.get_or_create(
                    course=course,
                    stage_number=stage_num,
                    defaults={
                        "stage_title": title,
                        "years_from": y_from,
                        "years_to": y_to,
                        "goal": goal,
                        "skills": st_skills,
                        "capabilities": spec["capabilities"],
                        "job_titles": [title],
                        "learning_paths": [spec["course_title"]],
                        "recommended_projects": [p["title"] for p in spec["projects"]],
                    },
                )

        User = get_user_model()
        if not User.objects.filter(email__iexact="demo@octocv.local").exists():
            demo = User.objects.create_user(
                email="demo@octocv.local",
                password="demo1234",
                first_name="Demo",
                last_name="User",
                is_email_verified=True,
            )
            demo.save()

        if not User.objects.filter(email__iexact="admin@octocv.local").exists():
            User.objects.create_superuser(
                email="admin@octocv.local",
                password="admin1234",
                first_name="Admin",
                last_name="User",
                is_email_verified=True,
            )

        self.stdout.write(self.style.SUCCESS("Seeded local languages, courses, career maps, and demo/admin users."))
