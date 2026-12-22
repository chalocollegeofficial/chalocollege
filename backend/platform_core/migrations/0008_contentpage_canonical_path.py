from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('platform_core', '0007_contentpage_discovery_data')]
    operations = [migrations.AddField(
        model_name='contentpage', name='canonical_path',
        field=models.CharField(blank=True, max_length=600, null=True, unique=True),
    )]
