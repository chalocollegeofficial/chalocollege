from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("platform_core", "0008_contentpage_canonical_path")]
    operations = [migrations.AlterField(
        model_name="followup", name="owner",
        field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to="platform_core.user"),
    )]
