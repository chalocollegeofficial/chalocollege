import hashlib
import tempfile
from pathlib import Path
from django.test import TestCase
from platform_core.college_photos import import_photo_manifest
from platform_core.models import ContentPage,StoredAsset,Lead

class CollegePhotoImportTests(TestCase):
    def setUp(self):
        self.folder=tempfile.TemporaryDirectory();self.addCleanup(self.folder.cleanup)
        self.assets=Path(self.folder.name);self.data=b'RIFF'+(40).to_bytes(4,'little')+b'WEBPVP8 '+b'0'*40
        checksum=hashlib.sha256(self.data).hexdigest();(self.assets/(checksum+'.webp')).write_bytes(self.data)
        self.page=ContentPage.objects.create(path='/colleges/photo-test',kind='college',heading='Photo Test College',title='Original title',body_html='<p>Existing content</p>',published=True,college_data={'images':[],'city':'Noida','courses':[]})
        self.row={'path':self.page.path,'name':self.page.heading,'checksum':checksum,'filename':checksum+'.webp','source_url':'https://example.edu/campus.webp','source_page':'https://example.edu/','reviewed':True}
    def test_dry_run_then_idempotent_import_preserves_existing_content_and_private_records(self):
        lead=Lead.objects.create(name='Private enquiry',phone='9000000000',source='website')
        result=import_photo_manifest([self.row],self.assets,dry_run=True)
        self.assertEqual(result['ready'],1);self.assertFalse(StoredAsset.objects.exists())
        result=import_photo_manifest([self.row],self.assets);self.assertEqual(result['imported'],1)
        self.page.refresh_from_db();lead.refresh_from_db()
        self.assertTrue(self.page.college_data['images'][0].startswith('/media/'));self.assertEqual(self.page.title,'Original title');self.assertEqual(self.page.body_html,'<p>Existing content</p>');self.assertEqual(lead.name,'Private enquiry')
        asset=StoredAsset.objects.get();self.assertTrue(asset.is_public);self.assertEqual(bytes(asset.data),self.data)
        self.assertEqual(import_photo_manifest([self.row],self.assets)['preserved'],1);self.assertEqual(StoredAsset.objects.count(),1)
    def test_invalid_checksum_and_unreviewed_photos_do_not_change_the_database(self):
        (self.assets/self.row['filename']).write_bytes(b'invalid')
        with self.assertRaises(ValueError):import_photo_manifest([self.row],self.assets)
        self.assertFalse(StoredAsset.objects.exists());self.page.refresh_from_db();self.assertEqual(self.page.college_data['images'],[])
        (self.assets/self.row['filename']).write_bytes(self.data)
        with self.assertRaises(ValueError):import_photo_manifest([{**self.row,'reviewed':False}],self.assets)
    def test_existing_gallery_and_changed_college_identity_are_protected(self):
        self.page.college_data['images']=['/images/owned-campus.webp'];self.page.save()
        self.assertEqual(import_photo_manifest([self.row],self.assets)['preserved'],1)
        self.assertFalse(StoredAsset.objects.exists())
        self.page.college_data['images']=[];self.page.heading='Renamed campus';self.page.save()
        with self.assertRaises(ValueError):import_photo_manifest([self.row],self.assets)
