from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import GeneralUserInfo, Projects, Skills


class AccountAdministrationTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(email='student@example.com', password='student-pass')
        self.other = User.objects.create_user(email='other@example.com', password='other-pass')
        self.staff = User.objects.create_user(email='staff@example.com', password='staff-pass', is_staff=True)
        self.superuser = User.objects.create_superuser(email='admin@example.com', password='admin-pass')
        self.client = APIClient()

    def test_staff_access_and_privilege_boundaries(self):
        self.assertIn(self.client.get('/api/admin/users/').status_code, (401, 403))
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.get('/api/admin/users/').status_code, 403)
        self.client.force_authenticate(self.staff)
        result = self.client.get('/api/admin/users/')
        ids = {item['id'] for item in result.data['results']}
        self.assertIn(self.user.pk, ids)  # includes unverified users without assessments
        self.assertNotIn(self.superuser.pk, ids)
        self.assertEqual(self.client.get(f'/api/admin/users/{self.superuser.pk}/').status_code, 403)
        response = self.client.patch(f'/api/admin/users/{self.user.pk}/', {'is_superuser': True, 'is_staff': True}, format='json')
        self.assertEqual(response.status_code, 403)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_staff or self.user.is_superuser)

    def test_superuser_can_edit_and_delete_user_owned_data(self):
        self.client.force_authenticate(self.superuser)
        account = f'/api/admin/users/{self.user.pk}/'
        self.assertIn(self.staff.pk, {item['id'] for item in self.client.get('/api/admin/users/').data['results']})
        self.assertEqual(self.client.patch(account, {'first_name': 'Updated', 'motivation_grade': 3}, format='json').status_code, 200)
        self.assertEqual(self.client.patch(account, {'is_staff': True}, format='json').status_code, 200)
        self.assertEqual(self.client.patch(account, {'is_staff': False}, format='json').status_code, 200)
        project = self.client.post(account + 'records/projects/', {'title': 'First', 'features': ['API']}, format='json')
        self.assertEqual(project.status_code, 201)
        project_url = account + f"records/projects/{project.data['id']}/"
        self.assertEqual(self.client.patch(project_url, {'title': 'Changed'}, format='json').status_code, 200)
        self.assertEqual(Projects.objects.get(pk=project.data['id']).title, 'Changed')
        self.assertEqual(self.client.delete(f'/api/admin/users/{self.other.pk}/records/projects/{project.data["id"]}/').status_code, 404)

        skill = Skills.objects.create(skill='Shared skill')
        info = GeneralUserInfo.objects.create(user=self.user, full_name='Student', email=self.user.email, new_profile='')
        info.skills.add(skill)
        self.assertEqual(self.client.delete(account).status_code, 204)
        self.assertFalse(Projects.objects.filter(pk=project.data['id']).exists())
        self.assertTrue(Skills.objects.filter(pk=skill.pk).exists())
        self.assertEqual(self.client.delete(f'/api/admin/users/{self.superuser.pk}/').status_code, 400)
