from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("platform_core", "0006_legacysnapshot_storedasset_legacyrecord")]
    operations = [migrations.AddField(model_name="contentpage", name="discovery_data", field=models.JSONField(blank=True, default=dict))]
