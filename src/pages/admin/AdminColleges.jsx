import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/customSupabaseClient';
import { Button } from '@/components/ui/button';
import { Loader2, Plus, Trash2, Edit2, Upload, X, PlayCircle } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import RichTextEditor from "@/components/common/RichTextEditor";
import {
  COURSE_LEVEL_ADMIN_OPTIONS,
  DEFAULT_COURSE_LEVEL,
  getCourseLevelShortLabel,
  normalizeCourseLevel,
} from '@/lib/courseLevels';
import { getCollegeSeoCompleteness, getCourseSeoCompleteness } from '@/lib/seoQuality';

const createEmptySpecialization = () => ({ name: '', fee: '', duration: '' });
const createEmptyCourse = () => ({
  name: '',
  level: DEFAULT_COURSE_LEVEL,
  brochure_url: '',
  description: '',
  eligibility: '',
  entrance_exams: '',
  intake: '',
  curriculum: '',
  admission_process: '',
  career_opportunities: '',
  official_url: '',
  last_verified_at: '',
  subcategories: [createEmptySpecialization()],
});

const listToInput = (value) => Array.isArray(value) ? value.join(', ') : (value || '');
const inputToList = (value) => [...new Set(String(value || '').split(/[,\n;]+/).map((item) => item.trim()).filter(Boolean))];

const AdminColleges = () => {
  const [searchParams] = useSearchParams();
  const directEditHandledRef = useRef('');
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);

  // ✅ Preserve scroll position when opening/closing the dialog from deep in the list.
  // Root cause: DialogTrigger is bound to the "Add College" button at the top.
  // When we programmatically open the dialog for Edit, Radix restores focus to that trigger on close,
  // which scrolls the page back to the top. We prevent the default auto-focus and restore focus/scroll
  // to the element the user actually clicked.
  const lastActiveElementRef = useRef(null);
  const lastScrollYRef = useRef(0);

  const rememberScrollAndActiveElement = (el) => {
    // Store current scroll so we can restore it after closing the dialog.
    if (typeof window !== 'undefined') {
      lastScrollYRef.current = window.scrollY || 0;
    }
    lastActiveElementRef.current = el || (typeof document !== 'undefined' ? document.activeElement : null);
  };

  // ✅ NEW: Search
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const initialFormState = {
    college_name: '',
    city: '',
    state: '',
    category: '',
    fee_range: '',
    ranking: '',
    affiliation: '',

    // ✅ NEW
    brief_description: '', // 1-2 lines
    description: '',       // ✅ Rich HTML
    meta_title: '',
    meta_description: '',
    meta_keywords: '',
    data_source_url: '',
    last_verified_at: '',

    images: [],
    video_url: '',
    facilities: '',
    // ✅ FIX: Placements no longer as raw JSON string input
    placements: { average: '', highest: '' },
    // brochure_url moved to course categories

    // Course categories with specializations
    courses: [createEmptyCourse()],
  };

  const [formData, setFormData] = useState(initialFormState);

  // ✅ Debounce search (smooth typing)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // ✅ Fetch when search changes (also runs on first render)
  useEffect(() => {
    fetchColleges(debouncedSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const fetchColleges = async (search = '') => {
    try {
      setLoading(true);

      const q = (search || '').trim();
      let query = supabase
        .from('colleges')
        .select('*')
        .order('college_name');

      // ✅ Search by name/city/state/affiliation/category
      if (q) {
        query = query.or(
          `college_name.ilike.%${q}%,city.ilike.%${q}%,state.ilike.%${q}%,affiliation.ilike.%${q}%,category.ilike.%${q}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;

      setColleges(data || []);
    } catch (error) {
      console.error('Error fetching colleges:', error);
      toast({ variant: "destructive", title: "Failed to load colleges", description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleBrochureUpload = async (e, categoryIdx) => {
    try {
      setUploading(true);
      const file = e.target.files[0];
      if (!file) return;

      const fileExt = file.name.split('.').pop();
      const fileName = `brochures/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('documents')
        .getPublicUrl(fileName);

      setFormData((prev) => ({
        ...prev,
        courses: (prev.courses || []).map((c, i) =>
          i === categoryIdx ? { ...c, brochure_url: publicUrl } : c
        )
      }));
      toast({ title: "Brochure saved successfully" });
    } catch (error) {
      console.error('Error uploading brochure:', error);
      toast({ variant: "destructive", title: "Upload failed", description: error.message });
    } finally {
      setUploading(false);
    }
  };

  const handleImageUpload = async (e) => {
    try {
      setUploading(true);
      const files = Array.from(e.target.files);
      if (files.length === 0) return;

      if (formData.images.length + files.length > 5) {
        toast({ variant: "destructive", title: "Limit reached", description: "You can only have up to 5 images per college." });
        return;
      }

      const uploadPromises = files.map(async (file) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          throw new Error(`File ${file.name} is not a valid image (JPG, PNG, WebP only).`);
        }
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`File ${file.name} exceeds 5MB size limit.`);
        }

        const fileExt = file.name.split('.').pop();
        const fileName = `colleges/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('images')
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('images')
          .getPublicUrl(fileName);

        return publicUrl;
      });

      const uploadedUrls = await Promise.all(uploadPromises);
      setFormData(prev => ({
        ...prev,
        images: [...prev.images, ...uploadedUrls]
      }));

      toast({ title: "Images uploaded successfully" });
    } catch (error) {
      console.error('Error uploading images:', error);
      toast({ variant: "destructive", title: "Upload failed", description: error.message });
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (index) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  // ✅ Course category handlers
  const addCourseCategoryRow = () => {
    setFormData((prev) => ({
      ...prev,
      courses: [
        ...(prev.courses || []),
        createEmptyCourse()
      ]
    }));
  };

  const removeCourseCategoryRow = (idx) => {
    setFormData((prev) => ({
      ...prev,
      courses: (prev.courses || []).filter((_, i) => i !== idx)
    }));
  };

  const updateCourseCategoryRow = (idx, key, val) => {
    setFormData((prev) => ({
      ...prev,
      courses: (prev.courses || []).map((c, i) => i === idx ? { ...c, [key]: val } : c)
    }));
  };

  const addSubcategoryRow = (categoryIdx) => {
    setFormData((prev) => ({
      ...prev,
      courses: (prev.courses || []).map((c, i) => {
        if (i !== categoryIdx) return c;
        return {
          ...c,
          subcategories: [...(c.subcategories || []), createEmptySpecialization()]
        };
      })
    }));
  };

  const removeSubcategoryRow = (categoryIdx, subIdx) => {
    setFormData((prev) => ({
      ...prev,
      courses: (prev.courses || []).map((c, i) => {
        if (i !== categoryIdx) return c;
        return {
          ...c,
          subcategories: (c.subcategories || []).filter((_, s) => s !== subIdx)
        };
      })
    }));
  };

  const updateSubcategoryRow = (categoryIdx, subIdx, key, val) => {
    setFormData((prev) => ({
      ...prev,
      courses: (prev.courses || []).map((c, i) => {
        if (i !== categoryIdx) return c;
        return {
          ...c,
          subcategories: (c.subcategories || []).map((s, si) => si === subIdx ? { ...s, [key]: val } : s)
        };
      })
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const hasManualSeo = [formData.meta_title, formData.meta_description, formData.meta_keywords]
      .some((value) => String(value || '').trim() !== '');
    const hasProvenance = [formData.data_source_url, formData.last_verified_at]
      .some((value) => String(value || '').trim() !== '');
    let seoColumnsMissing = false;
    let provenanceColumnsMissing = false;

    try {
      // ✅ FIX: Placements now comes from simple fields (average/highest) and is saved as JSON object
      let placementsJson = {};

      // Backward-safe: if something somehow is still string, try parse; otherwise use object
      if (formData.placements && typeof formData.placements === 'object') {
        placementsJson = formData.placements;
      } else if (formData.placements && typeof formData.placements === 'string' && formData.placements.trim() !== '') {
        try {
          placementsJson = JSON.parse(formData.placements);
        } catch (e) {
          placementsJson = {};
        }
      }

      // Ensure only desired keys exist (average/highest) while keeping any existing keys if already there
      const avg = (placementsJson?.average ?? '').toString().trim();
      const high = (placementsJson?.highest ?? '').toString().trim();
      placementsJson = {
        ...placementsJson,
        average: avg,
        highest: high,
      };

      // Remove empty keys to avoid storing junk
      if (!placementsJson.average) delete placementsJson.average;
      if (!placementsJson.highest) delete placementsJson.highest;

      const cleanedCourses = (formData.courses || [])
        .map((c) => {
          const subcategories = (c.subcategories || [])
            .map((s) => ({
              name: (s.name || '').trim(),
              fee: (s.fee || '').trim(),
              duration: (s.duration || '').trim(),
            }))
            .filter((s) => s.name);

          const level = normalizeCourseLevel(c.level || DEFAULT_COURSE_LEVEL);
          return {
            name: (c.name || '').trim(),
            level: level || DEFAULT_COURSE_LEVEL,
            brochure_url: (c.brochure_url || '').trim(),
            description: (c.description || '').trim(),
            eligibility: (c.eligibility || '').trim(),
            entrance_exams: inputToList(c.entrance_exams),
            intake: (c.intake || '').trim(),
            curriculum: inputToList(c.curriculum),
            admission_process: (c.admission_process || '').trim(),
            career_opportunities: inputToList(c.career_opportunities),
            official_url: (c.official_url || '').trim(),
            last_verified_at: c.last_verified_at || null,
            subcategories,
          };
        })
        .filter((c) => c.name);

      const payload = {
        college_name: formData.college_name,
        city: formData.city,
        state: formData.state,
        category: formData.category,
        fee_range: formData.fee_range,
        ranking: formData.ranking,
        affiliation: formData.affiliation,

        // ✅ NEW
        brief_description: formData.brief_description,
        description: formData.description,
        meta_title: (formData.meta_title || '').trim() || null,
        meta_description: (formData.meta_description || '').trim() || null,
        meta_keywords: (formData.meta_keywords || '').trim() || null,
        data_source_url: (formData.data_source_url || '').trim() || null,
        last_verified_at: formData.last_verified_at || null,

        video_url: formData.video_url,
        placements: placementsJson,

        facilities: formData.facilities
          ? (typeof formData.facilities === 'string'
            ? formData.facilities.split(',').map(s => s.trim()).filter(Boolean)
            : formData.facilities)
          : [],

        courses: cleanedCourses,

        // images stored as TEXT in DB
        images: JSON.stringify(formData.images),
      };
      const seoKeys = ['meta_title', 'meta_description', 'meta_keywords'];
      const provenanceKeys = ['data_source_url', 'last_verified_at'];
      let savePayload = payload;
      let error = null;

      // Keep the admin usable while deployments are rolling out: Supabase rejects
      // unknown columns before writing, so it is safe to retry without only the
      // optional field group whose migration has not been applied yet.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const result = editingId
          ? await supabase.from('colleges').update(savePayload).eq('id', editingId)
          : await supabase.from('colleges').insert([savePayload]);
        error = result.error;
        if (!error) break;

        const message = error.message || '';
        const missingSeo = /meta_title|meta_description|meta_keywords/i.test(message);
        const missingProvenance = /data_source_url|last_verified_at/i.test(message);
        if (!missingSeo && !missingProvenance) break;

        if (missingSeo) seoColumnsMissing = true;
        if (missingProvenance) provenanceColumnsMissing = true;
        const keysToOmit = [
          ...(seoColumnsMissing ? seoKeys : []),
          ...(provenanceColumnsMissing ? provenanceKeys : []),
        ];
        savePayload = Object.fromEntries(
          Object.entries(payload).filter(([key]) => !keysToOmit.includes(key))
        );
      }

      if (error) throw error;

      toast({ title: editingId ? "Updated successfully" : "Created successfully" });
      if (seoColumnsMissing && hasManualSeo) {
        toast({
          variant: 'destructive',
          title: 'SEO fields not saved',
          description: 'Run SQL migration to add meta_title/meta_description/meta_keywords columns in colleges table.',
        });
      }
      if (provenanceColumnsMissing && hasProvenance) {
        toast({
          variant: 'destructive',
          title: 'Verification fields not saved',
          description: 'Run the content provenance migration to add data_source_url and last_verified_at.',
        });
      }
      fetchColleges(debouncedSearch);
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      console.error("Submission error:", error);
      toast({ variant: "destructive", title: "Error", description: error.message || "Failed to save college" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const { error } = await supabase.from('colleges').delete().eq('id', id);
      if (error) throw error;

      toast({ title: "Deleted successfully" });
      fetchColleges(debouncedSearch);
      setDeleteConfirmId(null);
    } catch (error) {
      toast({ variant: "destructive", title: "Delete failed", description: error.message });
    }
  };

  const handleEdit = (college, triggerEl) => {
    rememberScrollAndActiveElement(triggerEl);
    let parsedImages = [];
    if (Array.isArray(college.images)) {
      parsedImages = college.images;
    } else if (typeof college.images === 'string') {
      try {
        const parsed = JSON.parse(college.images);
        parsedImages = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
      } catch (e) {
        parsedImages = college.images ? [college.images] : [];
      }
    }

    // ✅ FIX: Placements now mapped to simple fields
    let placementsObj = { average: '', highest: '' };
    if (college.placements) {
      if (typeof college.placements === 'object') {
        placementsObj = { ...placementsObj, ...college.placements };
      } else if (typeof college.placements === 'string') {
        try {
          const parsed = JSON.parse(college.placements);
          if (parsed && typeof parsed === 'object') {
            placementsObj = { ...placementsObj, ...parsed };
          }
        } catch (e) {
          // ignore invalid
        }
      }
    }

    let courses = [];
    if (Array.isArray(college.courses)) {
      courses = college.courses;
    } else if (typeof college.courses === 'string') {
      try {
        const parsed = JSON.parse(college.courses);
        courses = Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        courses = [];
      }
    }
    courses = (courses || []).map((c) => {
      const subcategories = Array.isArray(c?.subcategories) ? c.subcategories : [];
      return {
        name: c?.name || '',
        level: normalizeCourseLevel(c?.level || DEFAULT_COURSE_LEVEL),
        brochure_url: c?.brochure_url || '',
        description: c?.description || '',
        eligibility: c?.eligibility || '',
        entrance_exams: listToInput(c?.entrance_exams),
        intake: c?.intake || '',
        curriculum: listToInput(c?.curriculum),
        admission_process: c?.admission_process || '',
        career_opportunities: listToInput(c?.career_opportunities),
        official_url: c?.official_url || '',
        last_verified_at: c?.last_verified_at ? String(c.last_verified_at).slice(0, 10) : '',
        subcategories: subcategories.length
          ? subcategories.map((s) => ({
            name: s?.name || '',
            fee: s?.fee || '',
            duration: s?.duration || '',
          }))
          : [createEmptySpecialization()],
      };
    });
    if (!courses.length) {
      courses = [createEmptyCourse()];
    }

    setFormData({
      college_name: college.college_name || '',
      city: college.city || '',
      state: college.state || '',
      category: college.category || '',
      fee_range: college.fee_range || '',
      ranking: college.ranking || '',
      affiliation: college.affiliation || '',

      brief_description: college.brief_description || '',
      description: college.description || '',
      meta_title: college.meta_title || '',
      meta_description: college.meta_description || '',
      meta_keywords: college.meta_keywords || '',
      data_source_url: college.data_source_url || '',
      last_verified_at: college.last_verified_at
        ? String(college.last_verified_at).slice(0, 10)
        : '',

      images: parsedImages,
      video_url: college.video_url || '',
      facilities: Array.isArray(college.facilities) ? college.facilities.join(', ') : (college.facilities || ''),
      placements: placementsObj,

      courses,
    });

    setEditingId(college.id);
    setIsDialogOpen(true);
  };

  useEffect(() => {
    const directEditId = searchParams.get('edit') || '';
    if (!directEditId || directEditHandledRef.current === directEditId || !colleges.length) return;
    const college = colleges.find((item) => String(item.id) === directEditId);
    if (!college) return;
    directEditHandledRef.current = directEditId;
    handleEdit(college);
    // handleEdit intentionally remains local to this editor; rerun only when URL/data changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colleges, searchParams]);

  const getCollegeCourses = (college) => {
    if (!college) return [];
    let raw = [];
    if (Array.isArray(college.courses)) raw = college.courses;
    if (typeof college.courses === 'string') {
      try {
        const parsed = JSON.parse(college.courses);
        raw = Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        raw = [];
      }
    }

    return (raw || []).map((c) => ({
      name: c?.name || '',
      level: normalizeCourseLevel(c?.level || DEFAULT_COURSE_LEVEL),
      brochure_url: c?.brochure_url || '',
      subcategories: Array.isArray(c?.subcategories) ? c.subcategories : []
    })).filter((c) => c.name);
  };

  const resetForm = () => {
    setFormData(initialFormState);
    setEditingId(null);
  };

  const formQuality = getCollegeSeoCompleteness(formData);

  return (
    <div>
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Manage Colleges</h1>

          <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button
                onClick={(e) => {
                  rememberScrollAndActiveElement(e.currentTarget);
                  // Ensure we start with a clean form when adding a new college.
                  if (editingId) resetForm();
                }}
              >
                <Plus className="mr-2 h-4 w-4" /> Add College
              </Button>
            </DialogTrigger>

            <DialogContent
              className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white"
              onCloseAutoFocus={(e) => {
                // Prevent Radix from returning focus to the DialogTrigger (Add College at top),
                // which scrolls the page to the top. We'll restore focus/scroll ourselves.
                e.preventDefault();

                if (typeof window === 'undefined') return;

                const y = lastScrollYRef.current || 0;
                const el = lastActiveElementRef.current;

                requestAnimationFrame(() => {
                  // Restore scroll first...
                  window.scrollTo(0, y);

                  // ...then restore focus without scrolling (supported in modern browsers).
                  if (el && typeof el.focus === 'function') {
                    try {
                      el.focus({ preventScroll: true });
                    } catch {
                      el.focus();
                    }
                  }

                  // Double-ensure scroll is preserved even if focus fallback scrolls.
                  window.scrollTo(0, y);
                });
              }}
            >
              <DialogHeader>
                <DialogTitle>{editingId ? 'Edit College' : 'Add New College'}</DialogTitle>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-indigo-950">SEO & data completeness</h3>
                      <p className="mt-1 text-xs text-indigo-800">Calculated only from real information entered in this form.</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-sm font-bold ${formQuality.score >= 80 ? 'bg-green-100 text-green-800' : formQuality.score >= 55 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                      {formQuality.score}% complete
                    </span>
                  </div>
                  {formQuality.missing.length > 0 && (
                    <p className="mt-3 text-xs text-indigo-900">
                      Next: {formQuality.missing.slice(0, 6).join(', ')}{formQuality.missing.length > 6 ? ', and more' : ''}.
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-1">
                    <label className="block text-sm font-medium mb-1">College Name</label>
                    <input
                      required
                      className="w-full p-2 border rounded"
                      value={formData.college_name}
                      onChange={e => setFormData({ ...formData, college_name: e.target.value })}
                    />
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium mb-1">City</label>
                    <input
                      required
                      className="w-full p-2 border rounded"
                      value={formData.city}
                      onChange={e => setFormData({ ...formData, city: e.target.value })}
                    />
                  </div>

                  <div className="col-span-1">
                    <label className="block text-sm font-medium mb-1">State</label>
                    <input
                      required
                      className="w-full p-2 border rounded"
                      value={formData.state}
                      onChange={e => setFormData({ ...formData, state: e.target.value })}
                      placeholder="e.g. Uttar Pradesh"
                    />
                  </div>
                </div>

                <div className="border p-4 rounded bg-gray-50 space-y-3">
                  <h3 className="font-semibold text-gray-700">Media Gallery</h3>

                  <div>
                    <label className="block text-sm font-medium mb-2">College Images (Max 5)</label>
                    <div className="flex items-center gap-4 mb-3">
                      <label className="cursor-pointer bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700 transition flex items-center">
                        <Upload className="w-4 h-4 mr-2" /> Upload Images
                        <input
                          type="file"
                          multiple
                          accept="image/png, image/jpeg, image/webp"
                          onChange={handleImageUpload}
                          className="hidden"
                          disabled={uploading || formData.images.length >= 5}
                        />
                      </label>
                      {uploading && <Loader2 className="animate-spin text-blue-600 w-5 h-5" />}
                      <span className="text-sm text-gray-500">{formData.images.length}/5 images used</span>
                    </div>

                    {formData.images.length > 0 && (
                      <div className="grid grid-cols-5 gap-2">
                        {formData.images.map((img, idx) => (
                          <div key={idx} className="relative group border rounded-lg overflow-hidden h-20 bg-white">
                            <img src={img} alt="preview" className="h-full w-full object-cover" />
                            <button
                              type="button"
                              onClick={() => removeImage(idx)}
                              className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1 flex items-center gap-2">
                      <PlayCircle className="w-4 h-4" /> Promotional Video (Optional)
                    </label>
                    <input
                      className="w-full p-2 border rounded"
                      value={formData.video_url}
                      onChange={e => setFormData({ ...formData, video_url: e.target.value })}
                      placeholder="https://youtube.com/..."
                    />
                    <p className="text-xs text-gray-500 mt-1">Paste a YouTube or Vimeo link.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Fee Range</label>
                    <input
                      required
                      className="w-full p-2 border rounded"
                      value={formData.fee_range}
                      onChange={e => setFormData({ ...formData, fee_range: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Ranking</label>
                    <input
                      required
                      className="w-full p-2 border rounded"
                      value={formData.ranking}
                      onChange={e => setFormData({ ...formData, ranking: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Category</label>
                    <select
                      required
                      className="w-full p-2 border rounded bg-white"
                      value={formData.category}
                      onChange={e => setFormData({ ...formData, category: e.target.value })}
                    >
                      <option value="">Select category</option>
                      <option value="Government">Government</option>
                      <option value="Semi-Government">Semi-Government</option>
                      <option value="Private">Private</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Affiliation (e.g., NAAC A+, UGC)</label>
                  <input
                    className="w-full p-2 border rounded"
                    value={formData.affiliation}
                    onChange={e => setFormData({ ...formData, affiliation: e.target.value })}
                    placeholder="e.g. NAAC A+"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Brief Description (1–2 lines)</label>
                  <textarea
                    rows={2}
                    className="w-full p-2 border rounded"
                    value={formData.brief_description}
                    onChange={e => setFormData({ ...formData, brief_description: e.target.value })}
                    placeholder="Short summary shown near image (1–2 lines)"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="flex justify-between text-sm font-medium mb-1">
                      <span>SEO Title</span><span className="text-xs text-gray-500">{String(formData.meta_title || '').length}/65</span>
                    </label>
                    <input
                      className="w-full p-2 border rounded"
                      value={formData.meta_title}
                      onChange={e => setFormData({ ...formData, meta_title: e.target.value })}
                      placeholder="Custom title for Google result (optional)"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">SEO Keywords</label>
                    <input
                      className="w-full p-2 border rounded"
                      value={formData.meta_keywords}
                      onChange={e => setFormData({ ...formData, meta_keywords: e.target.value })}
                      placeholder="engineering college, mba college, ..."
                    />
                  </div>
                </div>

                <div>
                  <label className="flex justify-between text-sm font-medium mb-1">
                    <span>SEO Description</span><span className="text-xs text-gray-500">{String(formData.meta_description || '').length}/170</span>
                  </label>
                  <textarea
                    rows={2}
                    className="w-full p-2 border rounded"
                    value={formData.meta_description}
                    onChange={e => setFormData({ ...formData, meta_description: e.target.value })}
                    placeholder="Custom description for search snippets (optional)"
                  />
                </div>

                <div className="border p-4 rounded bg-blue-50/60 space-y-3">
                  <div>
                    <h3 className="font-semibold text-gray-800">Information source & verification</h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Use the college's official website or another primary source. These details are shown publicly.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">Official / source URL</label>
                      <input
                        type="url"
                        className="w-full p-2 border rounded"
                        value={formData.data_source_url}
                        onChange={e => setFormData({ ...formData, data_source_url: e.target.value })}
                        placeholder="https://college.edu/"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Last verified date</label>
                      <input
                        type="date"
                        className="w-full p-2 border rounded bg-white"
                        value={formData.last_verified_at}
                        onChange={e => setFormData({ ...formData, last_verified_at: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Full Description (Rich Text)</label>
                  <RichTextEditor
                    value={formData.description}
                    onChange={(val) => setFormData({ ...formData, description: val })}
                    placeholder="Bold/Italic/Heading use karo..."
                  />
                </div>

                <div className="border p-4 rounded bg-gray-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-gray-700">Course Categories & Specializations</h3>
                    <Button type="button" variant="outline" onClick={addCourseCategoryRow}>
                      <Plus className="w-4 h-4 mr-2" /> Add Category
                    </Button>
                  </div>

                  <div className="space-y-4">
                    {(formData.courses || []).map((c, idx) => (
                      <div key={idx} className="border rounded bg-white p-3 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-semibold text-gray-600">Course data completeness</p>
                          <span className={`rounded-full px-2 py-1 text-xs font-bold ${getCourseSeoCompleteness(c).score >= 80 ? 'bg-green-100 text-green-800' : getCourseSeoCompleteness(c).score >= 55 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                            {getCourseSeoCompleteness(c).score}%
                          </span>
                        </div>
                        <div className="grid grid-cols-12 gap-2 items-center">
                          <div className="col-span-6">
                            <input
                              className="w-full p-2 border rounded"
                              value={c.name}
                              onChange={(e) => updateCourseCategoryRow(idx, 'name', e.target.value)}
                              placeholder="Category (e.g. B.Tech)"
                            />
                          </div>
                          <div className="col-span-3">
                            <select
                              className="w-full p-2 border rounded bg-white"
                              value={normalizeCourseLevel(c.level || DEFAULT_COURSE_LEVEL)}
                              onChange={(e) => updateCourseCategoryRow(idx, 'level', e.target.value)}
                            >
                              {COURSE_LEVEL_ADMIN_OPTIONS.map((levelOption) => (
                                <option key={levelOption.value} value={levelOption.value}>
                                  {levelOption.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="col-span-3 flex justify-end">
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => removeCourseCategoryRow(idx)}
                              disabled={(formData.courses || []).length === 1}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>

                        <div className="pl-1 space-y-2">
                          <div>
                            <label className="block text-xs font-medium mb-1">Category Brochure Link (PDF)</label>
                            <input
                              className="w-full p-2 border rounded text-sm"
                              value={c.brochure_url || ''}
                              onChange={(e) => updateCourseCategoryRow(idx, 'brochure_url', e.target.value)}
                              placeholder="https://example.com/brochure.pdf"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium mb-1">Upload Brochure (PDF)</label>
                            <div className="flex gap-2 items-center">
                              <input
                                type="file"
                                accept="application/pdf"
                                onChange={(e) => handleBrochureUpload(e, idx)}
                                className="block w-full text-xs text-gray-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                              />
                              {uploading && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
                            </div>
                          </div>
                          {c.brochure_url && <p className="text-xs text-green-600 mt-1">Brochure saved.</p>}
                        </div>

                        <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 space-y-3">
                          <div>
                            <h4 className="text-sm font-semibold text-gray-800">Verified course facts</h4>
                            <p className="mt-1 text-xs text-gray-500">Unknown fields blank chhodo; guessed values enter mat karo.</p>
                          </div>
                          <div>
                            <label className="block text-xs font-medium mb-1">Unique course description</label>
                            <textarea
                              rows={3}
                              className="w-full p-2 border rounded bg-white text-sm"
                              value={c.description || ''}
                              onChange={(e) => updateCourseCategoryRow(idx, 'description', e.target.value)}
                              placeholder="Describe verified curriculum focus and educational outcome."
                            />
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium mb-1">Eligibility</label>
                              <textarea rows={2} className="w-full p-2 border rounded bg-white text-sm" value={c.eligibility || ''} onChange={(e) => updateCourseCategoryRow(idx, 'eligibility', e.target.value)} placeholder="Minimum qualification and criteria" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium mb-1">Admission process</label>
                              <textarea rows={2} className="w-full p-2 border rounded bg-white text-sm" value={c.admission_process || ''} onChange={(e) => updateCourseCategoryRow(idx, 'admission_process', e.target.value)} placeholder="Application, test, counseling and confirmation steps" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium mb-1">Accepted entrance exams</label>
                              <input className="w-full p-2 border rounded bg-white text-sm" value={c.entrance_exams || ''} onChange={(e) => updateCourseCategoryRow(idx, 'entrance_exams', e.target.value)} placeholder="JEE Main, CUET (comma separated)" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium mb-1">Published intake / seats</label>
                              <input className="w-full p-2 border rounded bg-white text-sm" value={c.intake || ''} onChange={(e) => updateCourseCategoryRow(idx, 'intake', e.target.value)} placeholder="e.g. 120 seats" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium mb-1">Curriculum highlights</label>
                              <input className="w-full p-2 border rounded bg-white text-sm" value={c.curriculum || ''} onChange={(e) => updateCourseCategoryRow(idx, 'curriculum', e.target.value)} placeholder="Core subjects, labs, project (comma separated)" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium mb-1">Career opportunities</label>
                              <input className="w-full p-2 border rounded bg-white text-sm" value={c.career_opportunities || ''} onChange={(e) => updateCourseCategoryRow(idx, 'career_opportunities', e.target.value)} placeholder="Roles or pathways (comma separated)" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium mb-1">Official course URL</label>
                              <input type="url" className="w-full p-2 border rounded bg-white text-sm" value={c.official_url || ''} onChange={(e) => updateCourseCategoryRow(idx, 'official_url', e.target.value)} placeholder="https://college.edu/program" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium mb-1">Course last verified</label>
                              <input type="date" className="w-full p-2 border rounded bg-white text-sm" value={c.last_verified_at || ''} onChange={(e) => updateCourseCategoryRow(idx, 'last_verified_at', e.target.value)} />
                            </div>
                          </div>
                        </div>

                        <div className="pl-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-gray-600">Specializations</p>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => addSubcategoryRow(idx)}
                            >
                              <Plus className="w-3 h-3 mr-1" /> Add Specialization
                            </Button>
                          </div>

                          <div className="space-y-2 mt-2">
                            {(c.subcategories || []).map((s, sIdx) => (
                              <div key={sIdx} className="grid grid-cols-12 gap-2 items-center">
                                <div className="col-span-5">
                                  <input
                                    className="w-full p-2 border rounded"
                                    value={s.name}
                                    onChange={(e) => updateSubcategoryRow(idx, sIdx, 'name', e.target.value)}
                                    placeholder="Specialization (e.g. AI)"
                                  />
                                </div>
                                <div className="col-span-4">
                                  <input
                                    className="w-full p-2 border rounded"
                                    value={s.fee}
                                    onChange={(e) => updateSubcategoryRow(idx, sIdx, 'fee', e.target.value)}
                                    placeholder="Fee (e.g. Rs 1.4L/year)"
                                  />
                                </div>
                                <div className="col-span-2">
                                  <input
                                    className="w-full p-2 border rounded"
                                    value={s.duration}
                                    onChange={(e) => updateSubcategoryRow(idx, sIdx, 'duration', e.target.value)}
                                    placeholder="Duration"
                                  />
                                </div>
                                <div className="col-span-1 flex justify-end">
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => removeSubcategoryRow(idx, sIdx)}
                                    disabled={(c.subcategories || []).length === 1}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                    <p className="text-xs text-gray-500">At least 1 category required. Blank names will be ignored.</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Facilities (comma separated)</label>
                  <input
                    className="w-full p-2 border rounded"
                    value={formData.facilities}
                    onChange={e => setFormData({ ...formData, facilities: e.target.value })}
                    placeholder="WiFi, Hostel, Library"
                  />
                </div>

                {/* ✅ FIX: Replace JSON textarea with two simple inputs */}
                <div>
                  <label className="block text-sm font-medium mb-1">Placements</label>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Average Package</label>
                      <input
                        className="w-full p-2 border rounded"
                        value={formData.placements?.average || ''}
                        onChange={e =>
                          setFormData({
                            ...formData,
                            placements: { ...(formData.placements || {}), average: e.target.value }
                          })
                        }
                        placeholder="e.g. 10 LPA"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">Highest Package</label>
                      <input
                        className="w-full p-2 border rounded"
                        value={formData.placements?.highest || ''}
                        onChange={e =>
                          setFormData({
                            ...formData,
                            placements: { ...(formData.placements || {}), highest: e.target.value }
                          })
                        }
                        placeholder="e.g. 50 LPA"
                      />
                    </div>
                  </div>
                </div>

                <Button type="submit" disabled={isSubmitting} className="w-full">
                  {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : (editingId ? 'Update College' : 'Add College')}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex items-center gap-3">
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search college by name, city, state, affiliation..."
            className="w-full max-w-xl p-2 border rounded bg-white"
          />
          {searchTerm && (
            <Button type="button" variant="outline" onClick={() => setSearchTerm('')}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {/*
        IMPORTANT UX FIX:
        - We keep the list rendered while refetching so the page doesn't "jump" (scroll gets clamped when content disappears).
        - For the initial load (no data yet), we show a centered loader.
      */}
      {loading && colleges.length === 0 ? (
        <div className="flex justify-center p-10"><Loader2 className="animate-spin" /></div>
      ) : (
        <>
          {colleges.length === 0 ? (
            <div className="p-6 bg-white rounded shadow text-center text-gray-500">
              No colleges found for: <span className="font-semibold">{debouncedSearch || '—'}</span>
            </div>
          ) : (
            <div className="grid gap-4">
              {colleges.map((college) => {
                const courseCategories = getCollegeCourses(college);
                const quality = getCollegeSeoCompleteness(college);
                return (
                  <div key={college.id} className="bg-white p-4 rounded-lg shadow flex justify-between items-center">
                    <div>
                      <h3 className="font-bold text-lg">{college.college_name}</h3>
                      <p className="text-sm text-gray-500">
                        {college.city}{college.state ? `, ${college.state}` : ''} • {college.fee_range}
                      </p>
                      {college.brief_description && (
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">{college.brief_description}</p>
                      )}
                      {college.category && <p className="text-xs text-gray-400 mt-1">Category: {college.category}</p>}
                      {college.affiliation && <p className="text-xs text-gray-400 mt-1">Affiliation: {college.affiliation}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2 py-1 text-xs font-bold ${quality.score >= 80 ? 'bg-green-100 text-green-800' : quality.score >= 55 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                          SEO/data {quality.score}%
                        </span>
                        {quality.missing.length > 0 && (
                          <span className="text-xs text-gray-500">Missing: {quality.missing.slice(0, 3).join(', ')}</span>
                        )}
                      </div>
                      {college.video_url && (
                        <span className="text-xs text-blue-600 flex items-center mt-1">
                          <PlayCircle className="w-3 h-3 mr-1" /> Video Link Active
                        </span>
                      )}
                      {courseCategories.length > 0 && (
                        <div className="mt-2">
                          <p className="text-xs font-semibold text-gray-600">Courses</p>
                          <ol className="text-xs text-gray-600 space-y-1 mt-1">
                            {courseCategories.map((course, idx) => {
                              const label = `${idx + 1}.`;
                              const hasSubs = Array.isArray(course?.subcategories) && course.subcategories.length > 0;
                              return (
                                <li key={`${course?.name || 'course'}-${idx}`}>
                                  <span className="font-semibold">{label}</span>{' '}
                                  {course?.name || 'Course'}
                                  {course?.level ? ` (${getCourseLevelShortLabel(course.level)})` : ''}
                                  {hasSubs && (
                                    <ol className="ml-4 mt-1 space-y-1">
                                      {course.subcategories.map((sub, subIdx) => {
                                        const subLabel = `${idx + 1}.${subIdx + 1}`;
                                        const subFeeText = sub?.fee ? ` - ${sub.fee}` : '';
                                        const subDurationText = sub?.duration ? ` (${sub.duration})` : '';
                                        return (
                                          <li key={`${sub?.name || 'sub'}-${idx}-${subIdx}`}>
                                            <span className="font-semibold">{subLabel}</span>{' '}
                                            {sub?.name || 'Specialization'}{subDurationText}{subFeeText}
                                          </li>
                                        );
                                      })}
                                    </ol>
                                  )}
                                </li>
                              );
                            })}
                          </ol>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => handleEdit(college, e.currentTarget)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>

                      {deleteConfirmId === college.id ? (
                        <div className="flex gap-2">
                          <Button variant="destructive" size="sm" onClick={() => handleDelete(college.id)}>Confirm</Button>
                          <Button variant="outline" size="sm" onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
                        </div>
                      ) : (
                        <Button variant="destructive" size="sm" onClick={() => setDeleteConfirmId(college.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Small non-jumpy indicator when we refetch while list is already on screen */}
      {loading && colleges.length > 0 && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm text-gray-600 shadow">
          <Loader2 className="h-4 w-4 animate-spin" /> Updating list...
        </div>
      )}
    </div>
  );
};

export default AdminColleges;
