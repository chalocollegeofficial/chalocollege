import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Globe2,
  GraduationCap,
  Home,
  Loader2,
  Map as MapIcon,
  RefreshCw,
  Search,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/customSupabaseClient';
import {
  getBlogSeoCompleteness,
  getCollegeSeoCompleteness,
  getCourseSeoCompleteness,
  getPgSeoCompleteness,
} from '@/lib/seoQuality';
import { createBlogSlug, createCollegeSlug, createCourseSlug } from '@/utils/slug';
import { getPgPath, isPgSeoEligible } from '@/lib/pgSeo';

const SITE_URL = 'https://aaocollege.com';

const parseArray = (value) => {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
};

const scoreTone = (score) => {
  if (score >= 80) return {
    label: 'Good',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bar: 'bg-emerald-500',
  };
  if (score >= 50) return {
    label: 'Needs work',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    bar: 'bg-amber-500',
  };
  return {
    label: 'Critical',
    badge: 'bg-red-50 text-red-700 border-red-200',
    bar: 'bg-red-500',
  };
};

const typeMeta = {
  college: { label: 'College', icon: Building2, style: 'bg-blue-50 text-blue-700' },
  course: { label: 'Course', icon: GraduationCap, style: 'bg-violet-50 text-violet-700' },
  blog: { label: 'Blog', icon: FileText, style: 'bg-orange-50 text-orange-700' },
  pg: { label: 'PG', icon: Home, style: 'bg-cyan-50 text-cyan-700' },
};

const StatCard = ({ icon: Icon, title, value, help, tone = 'blue' }) => {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-gray-950">{value}</p>
          <p className="mt-1 text-xs leading-5 text-gray-500">{help}</p>
        </div>
        <span className={`rounded-xl p-3 ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
};

const StatusLine = ({ ok, pending = false, title, description }) => {
  const Icon = pending ? Loader2 : ok ? CheckCircle2 : XCircle;
  const color = pending ? 'text-blue-600' : ok ? 'text-emerald-600' : 'text-red-600';

  return (
    <div className="flex items-start gap-3 rounded-xl border border-gray-100 bg-gray-50/70 p-4">
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${color} ${pending ? 'animate-spin' : ''}`} />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900">{title}</p>
        <p className="mt-1 text-xs leading-5 text-gray-500">{description}</p>
      </div>
    </div>
  );
};

const xmlDocument = (source) => {
  const document = new DOMParser().parseFromString(source, 'application/xml');
  if (document.getElementsByTagName('parsererror').length) {
    throw new Error('Invalid XML returned by the server.');
  }
  return document;
};

const localAssetPath = (url) => {
  try {
    return new URL(url, window.location.origin).pathname;
  } catch {
    return url;
  }
};

const AdminSeoDashboardContent = () => {
  const [records, setRecords] = useState({ colleges: [], blogs: [], pgListings: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dataError, setDataError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [technical, setTechnical] = useState({
    loading: true,
    robotsOk: false,
    sitemapOk: false,
    robotsDescription: 'Checking robots.txt…',
    sitemapDescription: 'Checking sitemap index…',
    childSitemaps: [],
    totalUrls: 0,
    error: '',
  });
  const [copied, setCopied] = useState(false);

  const loadContent = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setDataError('');

    try {
      const [collegeResult, blogResult, pgResult] = await Promise.all([
        supabase.from('colleges').select('*').order('college_name'),
        supabase.from('blogs').select('*').order('created_at', { ascending: false }),
        supabase.from('pg_listings').select('*').order('created_at', { ascending: false }),
      ]);
      const error = collegeResult.error || blogResult.error || pgResult.error;
      if (error) throw error;

      setRecords({
        colleges: collegeResult.data || [],
        blogs: blogResult.data || [],
        pgListings: pgResult.data || [],
      });
    } catch (error) {
      console.error('SEO dashboard content error:', error);
      setDataError(error?.message || 'SEO content data could not be loaded.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadTechnicalHealth = useCallback(async () => {
    setTechnical((current) => ({ ...current, loading: true, error: '' }));

    try {
      const [robotsResponse, sitemapResponse] = await Promise.all([
        fetch('/robots.txt', { cache: 'no-store' }),
        fetch('/sitemap.xml', { cache: 'no-store' }),
      ]);
      if (!robotsResponse.ok) throw new Error(`robots.txt returned HTTP ${robotsResponse.status}`);
      if (!sitemapResponse.ok) throw new Error(`sitemap.xml returned HTTP ${sitemapResponse.status}`);

      const [robotsText, sitemapText] = await Promise.all([
        robotsResponse.text(),
        sitemapResponse.text(),
      ]);
      const blocksEverything = /^\s*Disallow:\s*\/\s*$/im.test(robotsText);
      const advertisesSitemap = /^\s*Sitemap:\s*https?:\/\//im.test(robotsText);
      const rootDocument = xmlDocument(sitemapText);
      const isIndex = rootDocument.documentElement.localName === 'sitemapindex';
      const sitemapLocations = isIndex
        ? Array.from(rootDocument.getElementsByTagName('sitemap')).map((node) =>
            node.getElementsByTagName('loc')[0]?.textContent?.trim()
          ).filter(Boolean)
        : ['/sitemap.xml'];

      const childSitemaps = await Promise.all(sitemapLocations.map(async (location) => {
        const path = localAssetPath(location);
        const response = path === '/sitemap.xml' ? sitemapResponse : await fetch(path, { cache: 'no-store' });
        if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
        const source = path === '/sitemap.xml' ? sitemapText : await response.text();
        const document = xmlDocument(source);
        const urlNodes = Array.from(document.getElementsByTagName('url'));
        const latestModified = urlNodes
          .map((node) => node.getElementsByTagName('lastmod')[0]?.textContent?.trim())
          .filter(Boolean)
          .sort()
          .pop() || '';
        return {
          name: path.split('/').pop() || 'sitemap.xml',
          path,
          count: urlNodes.length,
          lastModified: latestModified,
        };
      }));
      const totalUrls = childSitemaps.reduce((sum, child) => sum + child.count, 0);

      setTechnical({
        loading: false,
        robotsOk: !blocksEverything && advertisesSitemap,
        sitemapOk: totalUrls > 0 && childSitemaps.every((child) => child.count > 0),
        robotsDescription: blocksEverything
          ? 'A site-wide Disallow rule is blocking crawlers.'
          : advertisesSitemap
            ? 'Googlebot is allowed and the sitemap is advertised.'
            : 'Crawling is allowed, but robots.txt does not advertise the sitemap.',
        sitemapDescription: `${totalUrls.toLocaleString('en-IN')} URLs found across ${childSitemaps.length} sitemap file${childSitemaps.length === 1 ? '' : 's'}.`,
        childSitemaps,
        totalUrls,
        error: '',
      });
    } catch (error) {
      console.error('SEO technical health error:', error);
      setTechnical((current) => ({
        ...current,
        loading: false,
        robotsOk: false,
        sitemapOk: false,
        error: error?.message || 'Technical SEO files could not be checked.',
        sitemapDescription: 'The live sitemap check failed.',
      }));
    }
  }, []);

  useEffect(() => {
    loadContent();
    loadTechnicalHealth();
  }, [loadContent, loadTechnicalHealth]);

  const contentItems = useMemo(() => {
    const items = [];

    records.colleges.forEach((college) => {
      const collegeQuality = getCollegeSeoCompleteness(college);
      const collegeSlug = createCollegeSlug(college);
      items.push({
        key: `college-${college.id}`,
        id: college.id,
        type: 'college',
        title: college.college_name || 'Untitled college',
        subtitle: [college.city, college.state].filter(Boolean).join(', ') || 'Location missing',
        score: collegeQuality.score,
        missing: collegeQuality.missing,
        indexable: Boolean(college.id),
        publicPath: `/colleges/${collegeSlug}`,
        editPath: `/admin/colleges?edit=${encodeURIComponent(college.id)}`,
      });

      parseArray(college.courses).forEach((course, index) => {
        if (!String(course?.name || '').trim()) return;
        const quality = getCourseSeoCompleteness(course);
        items.push({
          key: `course-${college.id}-${index}`,
          id: `${college.id}-${index}`,
          type: 'course',
          title: course.name,
          subtitle: college.college_name || 'College missing',
          score: quality.score,
          missing: quality.missing,
          indexable: true,
          publicPath: `/colleges/${collegeSlug}/courses/${createCourseSlug(course, index)}`,
          editPath: `/admin/colleges?edit=${encodeURIComponent(college.id)}`,
        });
      });
    });

    records.blogs.forEach((post) => {
      const quality = getBlogSeoCompleteness(post);
      const isPublished = post.is_published !== false;
      items.push({
        key: `blog-${post.id}`,
        id: post.id,
        type: 'blog',
        title: post.title || 'Untitled article',
        subtitle: isPublished ? (post.category || 'Category missing') : 'Draft article',
        score: quality.score,
        missing: isPublished ? quality.missing : ['publish the article', ...quality.missing],
        indexable: isPublished,
        publicPath: isPublished ? `/blog/${createBlogSlug(post)}/${post.id}` : '',
        editPath: `/admin/blogs?edit=${encodeURIComponent(post.id)}`,
      });
    });

    records.pgListings.forEach((listing) => {
      const quality = getPgSeoCompleteness(listing);
      const isEligible = isPgSeoEligible(listing);
      items.push({
        key: `pg-${listing.id}`,
        id: listing.id,
        type: 'pg',
        title: listing.pg_name || 'Untitled PG listing',
        subtitle: isEligible ? (listing.location || 'Location missing') : 'Approval required',
        score: quality.score,
        missing: isEligible ? quality.missing : ['approve the listing', ...quality.missing],
        indexable: isEligible,
        publicPath: isEligible ? getPgPath(listing) : '',
        editPath: `/admin/pg-listings?edit=${encodeURIComponent(listing.id)}`,
      });
    });

    return items.sort((a, b) => {
      if (a.indexable !== b.indexable) return a.indexable ? -1 : 1;
      return a.score - b.score || a.title.localeCompare(b.title);
    });
  }, [records]);

  const stats = useMemo(() => {
    const indexableItems = contentItems.filter((item) => item.indexable);
    const average = indexableItems.length
      ? Math.round(indexableItems.reduce((sum, item) => sum + item.score, 0) / indexableItems.length)
      : 0;
    return {
      average,
      strong: indexableItems.filter((item) => item.score >= 80).length,
      needsWork: indexableItems.filter((item) => item.score < 80).length,
      critical: indexableItems.filter((item) => item.score < 50).length,
      eligible: indexableItems.length,
      ineligible: contentItems.length - indexableItems.length,
    };
  }, [contentItems]);

  const issueSummary = useMemo(() => {
    const counts = new Map();
    contentItems.filter((item) => item.indexable).forEach((item) => {
      item.missing.forEach((issue) => counts.set(issue, (counts.get(issue) || 0) + 1));
    });
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 8);
  }, [contentItems]);

  const filteredItems = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return contentItems.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (statusFilter === 'critical' && (item.score >= 50 || !item.indexable)) return false;
      if (statusFilter === 'needs-work' && (item.score < 50 || item.score >= 80 || !item.indexable)) return false;
      if (statusFilter === 'good' && (item.score < 80 || !item.indexable)) return false;
      if (statusFilter === 'not-indexable' && item.indexable) return false;
      if (!query) return true;
      return [item.title, item.subtitle, item.type, ...item.missing]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [contentItems, searchTerm, statusFilter, typeFilter]);

  const refreshAll = () => {
    loadContent(true);
    loadTechnicalHealth();
  };

  const copySitemap = async () => {
    await navigator.clipboard.writeText(`${SITE_URL}/sitemap.xml`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const downloadReport = () => {
    const safeCell = (value) => {
      let output = String(value ?? '').replace(/"/g, '""');
      if (/^[=+\-@]/.test(output)) output = `'${output}`;
      return `"${output}"`;
    };
    const rows = [
      ['Type', 'Page', 'Score', 'Index eligible', 'Missing fields', 'Public URL'],
      ...filteredItems.map((item) => [
        typeMeta[item.type].label,
        item.title,
        item.score,
        item.indexable ? 'Yes' : 'No',
        item.missing.join('; '),
        item.publicPath ? `${SITE_URL}${item.publicPath}` : '',
      ]),
    ];
    const csv = rows.map((row) => row.map(safeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `seo-content-report-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto h-9 w-9 animate-spin text-blue-600" />
          <p className="mt-3 text-sm font-medium text-gray-600">Building your SEO report…</p>
        </div>
      </div>
    );
  }

  const visibleItems = filteredItems.slice(0, 150);
  const maxIssueCount = issueSummary[0]?.count || 1;

  return (
    <div className="space-y-7 pb-10">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 px-6 py-7 text-white shadow-xl sm:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-blue-200">
              <SearchCheck className="h-5 w-5" />
              SEO Control Center
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Indexing aur content SEO, ek hi jagah</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100/85 sm:text-base">
              Sitemap health monitor karo, weak pages prioritize karo, missing SEO fields identify karo aur seedha relevant editor me fix karo.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={refreshAll}
              disabled={refreshing || technical.loading}
              className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing || technical.loading ? 'animate-spin' : ''}`} />
              Refresh audit
            </Button>
            <Button type="button" onClick={downloadReport} className="bg-white text-blue-950 hover:bg-blue-50">
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </div>
      </section>

      {dataError && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Content audit could not be loaded</p>
            <p className="mt-1 text-sm">{dataError}</p>
          </div>
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={BarChart3}
          title="Average SEO score"
          value={`${stats.average}/100`}
          help={`Across ${stats.eligible.toLocaleString('en-IN')} index-eligible content pages`}
          tone={stats.average >= 80 ? 'green' : stats.average >= 50 ? 'amber' : 'red'}
        />
        <StatCard
          icon={Globe2}
          title="Sitemap URLs"
          value={technical.loading ? '…' : technical.totalUrls.toLocaleString('en-IN')}
          help="URLs currently discoverable through sitemap files"
          tone="blue"
        />
        <StatCard
          icon={CheckCircle2}
          title="Strong pages"
          value={stats.strong.toLocaleString('en-IN')}
          help="SEO completeness score of 80 or higher"
          tone="green"
        />
        <StatCard
          icon={AlertTriangle}
          title="Critical pages"
          value={stats.critical.toLocaleString('en-IN')}
          help={`${stats.needsWork.toLocaleString('en-IN')} need improvement; ${stats.ineligible.toLocaleString('en-IN')} need publish/approval`}
          tone={stats.critical ? 'red' : 'green'}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-bold text-gray-950">Technical indexability</h2>
              </div>
              <p className="mt-1 text-sm text-gray-500">Live checks from the same deployed SEO files Google reads.</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${technical.robotsOk && technical.sitemapOk ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
              {technical.loading ? 'Checking' : technical.robotsOk && technical.sitemapOk ? 'Healthy' : 'Action needed'}
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <StatusLine
              pending={technical.loading}
              ok={technical.robotsOk}
              title="robots.txt crawl access"
              description={technical.robotsDescription}
            />
            <StatusLine
              pending={technical.loading}
              ok={technical.sitemapOk}
              title="XML sitemap discovery"
              description={technical.sitemapDescription}
            />
          </div>

          {technical.error && (
            <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{technical.error}</p>
          )}

          {technical.childSitemaps.length > 0 && (
            <div className="mt-5 overflow-hidden rounded-xl border border-gray-200">
              <div className="grid grid-cols-[1fr_auto_auto] gap-3 bg-gray-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <span>Sitemap</span><span>URLs</span><span>Latest</span>
              </div>
              {technical.childSitemaps.map((child) => (
                <div key={child.path} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t border-gray-100 px-4 py-3 text-sm">
                  <a href={child.path} target="_blank" rel="noreferrer" className="truncate font-medium text-blue-700 hover:underline">
                    {child.name}
                  </a>
                  <span className="font-semibold text-gray-900">{child.count.toLocaleString('en-IN')}</span>
                  <span className="text-xs text-gray-500">{child.lastModified || '—'}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="button" variant="outline" size="sm" onClick={copySitemap}>
              {copied ? <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" /> : <Copy className="mr-2 h-4 w-4" />}
              {copied ? 'Copied' : 'Copy sitemap URL'}
            </Button>
            <a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">
              <Button type="button" variant="outline" size="sm">
                Open Search Console <ExternalLink className="ml-2 h-4 w-4" />
              </Button>
            </a>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-violet-600" />
            <h2 className="text-lg font-bold text-gray-950">Most common gaps</h2>
          </div>
          <p className="mt-1 text-sm text-gray-500">Fix high-volume gaps first for the largest overall SEO gain.</p>
          <div className="mt-5 space-y-4">
            {issueSummary.length ? issueSummary.map((issue) => (
              <div key={issue.label}>
                <div className="mb-1.5 flex items-center justify-between gap-4 text-sm">
                  <span className="truncate font-medium capitalize text-gray-700">{issue.label}</span>
                  <span className="font-semibold text-gray-950">{issue.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                    style={{ width: `${Math.max(5, Math.round((issue.count / maxIssueCount) * 100))}%` }}
                  />
                </div>
              </div>
            )) : (
              <div className="rounded-xl bg-emerald-50 p-5 text-sm text-emerald-800">
                No content completeness gaps found.
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 p-5 sm:p-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-bold text-gray-950">Page-level SEO worklist</h2>
              </div>
              <p className="mt-1 text-sm text-gray-500">Lowest scores appear first. Edit opens the exact source record.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_150px_170px]">
              <label className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search page or issue…"
                  className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="relative">
                <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <select
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                  className="h-10 w-full appearance-none rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-500"
                >
                  <option value="all">All types</option>
                  <option value="college">Colleges</option>
                  <option value="course">Courses</option>
                  <option value="blog">Blogs</option>
                  <option value="pg">PG listings</option>
                </select>
              </label>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-blue-500"
              >
                <option value="all">All statuses</option>
                <option value="critical">Critical (0–49)</option>
                <option value="needs-work">Needs work (50–79)</option>
                <option value="good">Good (80–100)</option>
                <option value="not-indexable">Not published/approved</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-6 py-3">Page</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">SEO score</th>
                <th className="px-4 py-3">Top missing fields</th>
                <th className="px-4 py-3">Indexing</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visibleItems.map((item) => {
                const meta = typeMeta[item.type];
                const TypeIcon = meta.icon;
                const tone = scoreTone(item.score);
                return (
                  <tr key={item.key} className="align-top transition-colors hover:bg-blue-50/30">
                    <td className="max-w-[290px] px-6 py-4">
                      <p className="truncate text-sm font-semibold text-gray-950" title={item.title}>{item.title}</p>
                      <p className="mt-1 truncate text-xs text-gray-500" title={item.subtitle}>{item.subtitle}</p>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.style}`}>
                        <TypeIcon className="h-3.5 w-3.5" /> {meta.label}
                      </span>
                    </td>
                    <td className="w-40 px-4 py-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-gray-950">{item.score}</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone.badge}`}>{tone.label}</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100">
                        <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${item.score}%` }} />
                      </div>
                    </td>
                    <td className="max-w-[300px] px-4 py-4">
                      {item.missing.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.missing.slice(0, 3).map((issue) => (
                            <span key={issue} className="rounded-md bg-gray-100 px-2 py-1 text-[11px] capitalize text-gray-600">{issue}</span>
                          ))}
                          {item.missing.length > 3 && (
                            <span className="px-1 py-1 text-[11px] font-medium text-gray-500">+{item.missing.length - 3} more</span>
                          )}
                        </div>
                      ) : <span className="text-xs font-medium text-emerald-700">All tracked fields complete</span>}
                    </td>
                    <td className="px-4 py-4">
                      {item.indexable ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" /> Eligible
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                          <AlertTriangle className="h-4 w-4" /> Action needed
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2">
                        {item.publicPath && (
                          <a href={item.publicPath} target="_blank" rel="noreferrer" title="Open public page">
                            <Button type="button" variant="outline" size="sm" className="px-2.5">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </a>
                        )}
                        <Link to={item.editPath}>
                          <Button type="button" size="sm">Fix SEO</Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!visibleItems.length && (
          <div className="px-6 py-14 text-center">
            <Search className="mx-auto h-8 w-8 text-gray-300" />
            <p className="mt-3 text-sm font-semibold text-gray-700">No pages match these filters.</p>
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-gray-100 px-6 py-4 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Showing {visibleItems.length.toLocaleString('en-IN')} of {filteredItems.length.toLocaleString('en-IN')} matching pages</span>
          {filteredItems.length > 150 && <span>Use filters or export CSV to inspect the complete report.</span>}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
          <MapIcon className="h-5 w-5 text-blue-700" />
          <h3 className="mt-3 font-bold text-blue-950">Sitemap submission</h3>
          <p className="mt-1 text-sm leading-6 text-blue-900/70">Search Console me sirf <strong>sitemap.xml</strong> submit karo; child sitemaps automatically discover ho jayenge.</p>
        </div>
        <div className="rounded-2xl border border-violet-100 bg-violet-50/70 p-5">
          <Sparkles className="h-5 w-5 text-violet-700" />
          <h3 className="mt-3 font-bold text-violet-950">Content priority</h3>
          <p className="mt-1 text-sm leading-6 text-violet-900/70">Critical pages par official sources, complete facts aur unique descriptions pehle complete karo.</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5">
          <ShieldCheck className="h-5 w-5 text-emerald-700" />
          <h3 className="mt-3 font-bold text-emerald-950">Automated build gate</h3>
          <p className="mt-1 text-sm leading-6 text-emerald-900/70"><code className="rounded bg-white/70 px-1.5 py-0.5">npm run build</code> sitemap, canonical, metadata aur index-directive audit ko verify karta hai.</p>
        </div>
      </section>
    </div>
  );
};

class SeoDashboardErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, details) {
    console.error('SEO dashboard render error:', error, details);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-10 w-10 text-red-600" />
        <h1 className="mt-4 text-2xl font-bold text-gray-950">SEO dashboard could not be displayed</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-gray-600">
          A content record or browser error interrupted the report. Reload the data and try again.
        </p>
        <Button type="button" className="mt-5" onClick={() => window.location.reload()}>
          <RefreshCw className="mr-2 h-4 w-4" /> Reload dashboard
        </Button>
      </div>
    );
  }
}

const AdminSeoDashboard = () => (
  <SeoDashboardErrorBoundary>
    <AdminSeoDashboardContent />
  </SeoDashboardErrorBoundary>
);

export default AdminSeoDashboard;
