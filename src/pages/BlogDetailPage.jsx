import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/customSupabaseClient';
import { Calendar, User, ArrowLeft, Clock, Share2, ThumbsUp, MessageSquare, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import SeoHead from '@/components/common/SeoHead';
import {
  autoDescriptionFromText,
  composeSeoTitle,
  extractKeywordsFromText,
  pickSeoDescription,
  pickSeoKeywords,
  pickSeoTitle,
  SITE_URL,
  stripHtml,
} from '@/lib/seo';
import { createBlogSlug } from '@/utils/slug';

const truncateTitle = (value = '', max = 58) => {
  const clean = String(value || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
};

const EDITORIAL_TEAM_URL = `${SITE_URL}/authors/aao-college-team`;

const toValidHttpUrl = (value) => {
  try {
    const parsed = new URL(String(value || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
};

const normalizeSourceUrls = (value) => {
  let entries = value;
  if (!Array.isArray(entries)) {
    const raw = String(value || '').trim();
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      entries = Array.isArray(parsed) ? parsed : [raw];
    } catch {
      entries = raw.split(/\r?\n/);
    }
  }

  return [...new Set(entries.map(toValidHttpUrl).filter(Boolean))];
};

const formatDisplayDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
};

const BlogDetailPage = () => {
  const { id: legacyId, blogId, blogSlug } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [likes, setLikes] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  
  // Comment Form State
  const [newCommentName, setNewCommentName] = useState('');
  const [newCommentText, setNewCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const resolvedId = blogId || legacyId;

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch Post
        const { data: postData, error: postError } = await supabase
          .from('blogs')
          .select('*')
          .eq('id', resolvedId)
          .eq('is_published', true)
          .single();
        
        if (postError) throw postError;
        setPost(postData);
        setLikes(postData.likes_count || 0);

        const relatedQuery = supabase
          .from('blogs')
          .select('id,title,slug,short_description,category,created_at')
          .eq('is_published', true)
          .order('created_at', { ascending: false })
          .limit(100);
        const { data: relatedData, error: relatedError } = await relatedQuery;
        if (!relatedError) {
          const allPosts = relatedData || [];
          const currentIndex = allPosts.findIndex((item) => item.id === resolvedId);
          const neighbours = currentIndex >= 0 && allPosts.length > 1
            ? [
                allPosts[(currentIndex - 1 + allPosts.length) % allPosts.length],
                allPosts[(currentIndex + 1) % allPosts.length],
              ]
            : [];
          const categoryMatches = allPosts.filter((item) =>
            item.id !== resolvedId &&
            postData.category &&
            String(item.category || '').toLowerCase() === String(postData.category).toLowerCase()
          );
          const fallback = allPosts.filter((item) => item.id !== resolvedId);
          setRelatedPosts(
            [...neighbours, ...categoryMatches, ...fallback]
              .filter((item, index, items) => item && items.findIndex((candidate) => candidate.id === item.id) === index)
              .slice(0, 8)
          );
        }

        // Check local storage for like status
        const likedPosts = JSON.parse(localStorage.getItem('liked_posts') || '[]');
        if (likedPosts.includes(resolvedId)) {
          setHasLiked(true);
        }

        // Fetch Approved Comments
        const { data: commentsData, error: commentsError } = await supabase
          .from('blog_comments')
          .select('*')
          .eq('blog_id', resolvedId)
          .eq('status', 'approved')
          .order('created_at', { ascending: false });

        if (commentsError) throw commentsError;
        setComments(commentsData || []);

      } catch (error) {
        console.error("Error fetching data", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [resolvedId]);

  useEffect(() => {
    if (!post?.id) return;
    const canonicalSlug = createBlogSlug(post);
    const expectedPath = `/blog/${canonicalSlug}/${post.id}`;
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : expectedPath;
    if (currentPath !== expectedPath) {
      navigate(expectedPath, { replace: true });
    }
  }, [blogId, blogSlug, navigate, post]);

  const canonicalPath = useMemo(
    () => (post?.id ? `/blog/${createBlogSlug(post)}/${post.id}` : '/blog'),
    [post]
  );

  const blogContentText = useMemo(
    () => `${post?.title || ''} ${post?.short_description || ''} ${stripHtml(post?.full_content || '')}`,
    [post]
  );

  const autoKeywords = useMemo(
    () => extractKeywordsFromText(blogContentText, { limit: 10, minLength: 4 }),
    [blogContentText]
  );

  const seoTitle = useMemo(
    () =>
      pickSeoTitle(
        post?.meta_title,
        composeSeoTitle([post?.title || truncateTitle(post?.short_description) || 'Blog', 'Aao College'])
      ),
    [post]
  );

  const seoDescription = useMemo(
    () =>
      pickSeoDescription(
        post?.meta_description,
        autoDescriptionFromText(post?.short_description || '', stripHtml(post?.full_content || ''), 170)
      ),
    [post]
  );

  const seoKeywords = useMemo(
    () =>
      pickSeoKeywords(post?.meta_keywords, [
        post?.title,
        post?.category,
        ...autoKeywords,
        'college admission blog',
        'career guidance',
      ]),
    [autoKeywords, post]
  );

  const sourceUrls = useMemo(() => normalizeSourceUrls(post?.source_urls), [post?.source_urls]);
  const articleImages = useMemo(() => {
    const primary = toValidHttpUrl(post?.image);
    const gallery = normalizeSourceUrls(post?.images);
    return [...new Set([primary, ...gallery].filter(Boolean))];
  }, [post?.image, post?.images]);
  const publishedDate = useMemo(() => formatDisplayDate(post?.created_at), [post?.created_at]);
  const updatedDate = useMemo(
    () => formatDisplayDate(post?.updated_at || post?.created_at),
    [post?.created_at, post?.updated_at]
  );
  const readingMinutes = useMemo(() => {
    const wordCount = stripHtml(post?.full_content || '').split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(wordCount / 220));
  }, [post?.full_content]);

  const articleSchema = useMemo(() => {
    if (!post?.id) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: seoDescription,
      author: {
        '@type': post.author ? 'Person' : 'Organization',
        name: post.author || 'Aao College Team',
        url: EDITORIAL_TEAM_URL,
      },
      ...(post.reviewed_by
        ? {
            editor: {
              '@type': 'Person',
              name: post.reviewed_by,
              url: EDITORIAL_TEAM_URL,
            },
          }
        : {}),
      publisher: {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Aao College',
        url: SITE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/logo.png`,
          width: 800,
          height: 800,
        },
      },
      datePublished: post.created_at,
      dateModified: post.updated_at || post.created_at,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': `${SITE_URL}${canonicalPath}`,
        ...(post.reviewed_by
          ? {
              reviewedBy: {
                '@type': 'Person',
                name: post.reviewed_by,
                url: EDITORIAL_TEAM_URL,
              },
              ...(post.updated_at || post.created_at
                ? { lastReviewed: String(post.updated_at || post.created_at).slice(0, 10) }
                : {}),
            }
          : {}),
      },
      image: articleImages.length ? articleImages : [`${SITE_URL}/og-banner.jpg`],
      ...(sourceUrls.length ? { citation: sourceUrls } : {}),
    };
  }, [articleImages, canonicalPath, post, seoDescription, sourceUrls]);

  const breadcrumbSchema = useMemo(() => {
    if (!post?.id) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: SITE_URL,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Blog',
          item: `${SITE_URL}/blog`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: post.title,
          item: `${SITE_URL}${canonicalPath}`,
        },
      ],
    };
  }, [canonicalPath, post]);

  const handleLike = async () => {
    if (hasLiked) return;

    try {
      const newCount = likes + 1;
      setLikes(newCount);
      setHasLiked(true);

      // Save to local storage to persist state locally
      const likedPosts = JSON.parse(localStorage.getItem('liked_posts') || '[]');
      localStorage.setItem('liked_posts', JSON.stringify([...likedPosts, resolvedId]));

      // Update Database
      const { error } = await supabase
        .from('blogs')
        .update({ likes_count: newCount })
        .eq('id', resolvedId);

      if (error) throw error;

    } catch (error) {
      console.error("Error liking post:", error);
      // Revert if error
      setLikes(likes);
      setHasLiked(false);
    }
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!newCommentName.trim() || !newCommentText.trim()) return;

    setSubmittingComment(true);
    try {
      const { error } = await supabase
        .from('blog_comments')
        .insert([{
          blog_id: resolvedId,
          user_name: newCommentName,
          comment_text: newCommentText,
          status: 'pending' // Default status
        }]);

      if (error) throw error;

      toast({
        title: "Comment Submitted!",
        description: "Your comment is awaiting moderation and will appear shortly.",
      });

      setNewCommentName('');
      setNewCommentText('');

    } catch (error) {
      console.error("Error submitting comment:", error);
      toast({
        variant: "destructive",
        title: "Submission Failed",
        description: "Please try again later."
      });
    } finally {
      setSubmittingComment(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!post) {
    return (
      <>
        <SeoHead title="Article Not Found | Aao College" includeCanonical={false} />
        <div className="min-h-screen flex flex-col items-center justify-center gap-4">
          <h1 className="text-2xl font-bold text-gray-800">Article Not Found</h1>
          <Button onClick={() => navigate('/blog')}>Back to Blog</Button>
        </div>
      </>
    );
  }

  return (
    <>
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        keywords={seoKeywords}
        canonicalPath={canonicalPath}
        ogType="article"
        ogImage={post.image || '/og-banner.jpg'}
        jsonLd={[articleSchema, breadcrumbSchema]}
      />

      <div className="bg-white min-h-screen pb-16">
        {/* Hero Image */}
        <div className="w-full h-[400px] relative bg-gray-900">
          <img 
             src={post.image || "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1600&h=900&q=80"}
             alt={post.title}
             width="1600"
             height="900"
             sizes="100vw"
             loading="eager"
             fetchPriority="high"
             decoding="async"
             className="w-full h-full object-cover opacity-60"
          />
          <div className="absolute inset-0 flex items-end">
            <div className="container mx-auto px-4 pb-12">
               <Button onClick={() => navigate('/blog')} variant="outline" className="mb-6 text-white border-white hover:bg-white hover:text-gray-900">
                 <ArrowLeft className="mr-2 h-4 w-4" /> Back to Blog
               </Button>
               <div className="max-w-3xl">
                 {post.category && (
                   <span className="bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-semibold mb-4 inline-block">
                     {post.category}
                   </span>
                 )}
                 <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 leading-tight">{post.title}</h1>
                 <div className="flex flex-wrap items-center text-gray-200 gap-x-6 gap-y-2 text-sm md:text-base">
                   <div className="flex items-center">
                     <User className="h-4 w-4 mr-2" />
                     {post.author}
                   </div>
                   <div className="flex items-center">
                     <Calendar className="h-4 w-4 mr-2" />
                     <time dateTime={post.created_at}>{publishedDate}</time>
                   </div>
                   <div className="flex items-center">
                     <Clock className="h-4 w-4 mr-2" />
                     {readingMinutes} min read
                   </div>
                 </div>
               </div>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 py-12">
          <nav aria-label="Breadcrumb" className="mb-8 text-sm text-gray-500">
            <ol className="flex flex-wrap items-center gap-2">
              <li><Link to="/" className="hover:text-blue-700">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link to="/blog" className="hover:text-blue-700">Blog</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-gray-800" aria-current="page">{post.title}</li>
            </ol>
          </nav>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
             {/* Main Content */}
             <div className="lg:col-span-8">
               <div className="prose prose-lg max-w-none text-gray-700 mb-12">
                 <p className="text-xl text-gray-600 leading-relaxed mb-8 font-medium border-l-4 border-blue-600 pl-4">
                   {post.short_description}
                 </p>
                 <div className="whitespace-pre-line">
                    {post.full_content}
                 </div>
                 
                 {/* Images Gallery if available */}
                 {post.images && (() => {
                    let imagesArr = [];
                    try {
                        imagesArr = typeof post.images === 'string' ? JSON.parse(post.images) : post.images;
                    } catch(e) {}
                    
                    if (Array.isArray(imagesArr) && imagesArr.length > 0) {
                        return (
                           <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-8">
                                {imagesArr.map((img, idx) => (
                                    <img
                                      key={idx}
                                      src={img}
                                      alt={`${post.title} gallery image ${idx + 1}`}
                                      width="640"
                                      height="360"
                                      loading="lazy"
                                      decoding="async"
                                      className="rounded-lg w-full h-40 object-cover"
                                    />
                                ))}
                           </div>
                        );
                    }
                    return null;
                  })()}
               </div>

               <aside className="rounded-xl border border-blue-100 bg-blue-50/60 p-5 mb-10" aria-label="Article editorial details">
                 <h2 className="text-base font-semibold text-gray-900 mb-3">About this article</h2>
                 <dl className="grid gap-2 text-sm text-gray-700 sm:grid-cols-2">
                   <div>
                     <dt className="font-medium text-gray-900 inline">Written by: </dt>
                     <dd className="inline">
                       <Link to="/about" className="text-blue-700 hover:underline">
                         {post.author || 'Aao College Team'}
                       </Link>
                     </dd>
                   </div>
                   {post.reviewed_by ? (
                     <div>
                       <dt className="font-medium text-gray-900 inline">Reviewed by: </dt>
                       <dd className="inline">
                         <Link to="/about" className="text-blue-700 hover:underline">{post.reviewed_by}</Link>
                       </dd>
                     </div>
                   ) : null}
                   {publishedDate ? (
                     <div>
                       <dt className="font-medium text-gray-900 inline">Published: </dt>
                       <dd className="inline"><time dateTime={post.created_at}>{publishedDate}</time></dd>
                     </div>
                   ) : null}
                   {updatedDate ? (
                     <div>
                       <dt className="font-medium text-gray-900 inline">Last updated: </dt>
                       <dd className="inline"><time dateTime={post.updated_at || post.created_at}>{updatedDate}</time></dd>
                     </div>
                   ) : null}
                 </dl>
                 <p className="text-xs text-gray-600 mt-3">
                   Content is prepared and checked by the Aao College editorial team for clarity and accuracy.
                 </p>
               </aside>

               {sourceUrls.length ? (
                 <section className="rounded-xl border border-gray-200 p-5 mb-10" aria-labelledby="article-sources-heading">
                   <h2 id="article-sources-heading" className="text-lg font-semibold text-gray-900 mb-3">Sources</h2>
                   <ol className="list-decimal pl-5 space-y-2 text-sm">
                     {sourceUrls.map((url) => (
                       <li key={url}>
                         <a href={url} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline break-all">
                           {url}
                         </a>
                       </li>
                     ))}
                   </ol>
                 </section>
               ) : null}

               {/* Interaction Section */}
               <div className="border-t border-b border-gray-200 py-6 mb-10 flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <Button 
                      onClick={handleLike} 
                      variant={hasLiked ? "secondary" : "outline"} 
                      className={`gap-2 ${hasLiked ? 'text-blue-600 bg-blue-50 border-blue-200' : ''}`}
                    >
                        <ThumbsUp className={`h-4 w-4 ${hasLiked ? 'fill-current' : ''}`} />
                        {hasLiked ? 'Liked' : 'Like'} ({likes})
                    </Button>
                    <div className="flex items-center text-gray-500 text-sm">
                        <MessageSquare className="h-4 w-4 mr-2" />
                        {comments.length} Comments
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" className="text-gray-500">
                    <Share2 className="h-4 w-4 mr-2" /> Share
                  </Button>
               </div>

               {/* Comment Section */}
               <div className="space-y-8">
                  <h3 className="text-2xl font-bold text-gray-900">Discussion</h3>
                  
                  {/* Comment Form */}
                  <div className="bg-gray-50 p-6 rounded-xl border border-gray-200">
                    <h4 className="font-semibold mb-4">Leave a comment</h4>
                    <form onSubmit={handleCommentSubmit} className="space-y-4">
                        <div>
                            <input 
                                required
                                type="text" 
                                placeholder="Your Name" 
                                className="w-full md:w-1/2 p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                                value={newCommentName}
                                onChange={e => setNewCommentName(e.target.value)}
                            />
                        </div>
                        <div>
                            <textarea 
                                required
                                rows={3}
                                placeholder="Share your thoughts..." 
                                className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                                value={newCommentText}
                                onChange={e => setNewCommentText(e.target.value)}
                            />
                        </div>
                        <Button type="submit" disabled={submittingComment} className="bg-blue-600 hover:bg-blue-700">
                            {submittingComment ? <Loader2 className="animate-spin h-4 w-4 mr-2"/> : <Send className="h-4 w-4 mr-2"/>}
                            Post Comment
                        </Button>
                    </form>
                  </div>

                  {/* Comments List */}
                  <div className="space-y-6">
                     {comments.length === 0 ? (
                        <p className="text-gray-500 italic text-center py-4">No comments yet. Be the first to share your thoughts!</p>
                     ) : (
                        comments.map(comment => (
                            <div key={comment.id} className="flex gap-4 p-4 bg-white border border-gray-100 rounded-lg shadow-sm">
                                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold flex-shrink-0">
                                    {comment.user_name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <h5 className="font-bold text-gray-900">{comment.user_name}</h5>
                                        <span className="text-xs text-gray-400">• {new Date(comment.created_at).toLocaleDateString()}</span>
                                    </div>
                                    <p className="text-gray-700 text-sm">{comment.comment_text}</p>
                                </div>
                            </div>
                        ))
                     )}
                  </div>
               </div>
             </div>

             {/* Sidebar */}
             <div className="lg:col-span-4 space-y-8">
                <div className="bg-blue-600 rounded-xl p-8 text-white text-center shadow-lg">
                   <h3 className="text-2xl font-bold mb-4">Need Admission Help?</h3>
                   <p className="text-blue-100 mb-6">Get expert guidance from our counselors and secure your seat in top colleges.</p>
                   <Button onClick={() => navigate('/contact')} className="w-full bg-white text-blue-600 hover:bg-blue-50 font-semibold">
                     Talk to Counselor
                   </Button>
                </div>

                {relatedPosts.length > 0 && (
                  <aside className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm" aria-labelledby="related-guides-heading">
                    <h2 id="related-guides-heading" className="text-xl font-bold text-gray-900 mb-4">Related guides</h2>
                    <div className="space-y-4">
                      {relatedPosts.map((related) => (
                        <article key={related.id}>
                          <Link
                            to={`/blog/${createBlogSlug(related)}/${related.id}`}
                            className="font-semibold leading-snug text-gray-900 hover:text-blue-700"
                          >
                            {related.title}
                          </Link>
                          {related.short_description ? (
                            <p className="mt-1 text-sm text-gray-600 line-clamp-2">{related.short_description}</p>
                          ) : null}
                        </article>
                      ))}
                    </div>
                    <Link to="/blog" className="mt-5 inline-flex text-sm font-semibold text-blue-700 hover:underline">
                      Browse all admission and career articles
                    </Link>
                  </aside>
                )}
             </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default BlogDetailPage;
