from rest_framework.permissions import BasePermission


class HasPassedTests(BasePermission):
    message = "Please complete all three onboarding assessments first."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_staff or user.is_superuser:
            return True
        return (
            user.motivation_grade is not None
            and user.computer_literacy_grade is not None
            and user.problem_solving_grade is not None
        )