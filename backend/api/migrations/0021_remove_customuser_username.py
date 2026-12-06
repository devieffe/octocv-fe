from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("api", "0020_careermap"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="customuser",
            name="username",
        ),
    ]
