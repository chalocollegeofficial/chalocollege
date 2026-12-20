from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("platform_core", "0004_examfeedstate")]
    operations = [migrations.AddField(model_name="contentpage", name="college_data", field=models.JSONField(blank=True, default=dict))]
