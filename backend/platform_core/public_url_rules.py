"""Readable public paths, independent of stable imported record identifiers."""

PUBLIC_PATHS = {
    '/compare': '/compare-colleges',
    '/emi-calculator': '/education-loan-emi-calculator',
    '/results': '/entrance-exam-results',
    '/application-forms': '/college-application-forms',
    '/blog': '/admission-guides',
    '/get-pg': '/student-accommodation',
    '/register-pg': '/list-student-accommodation',
    '/locations': '/college-locations',
    '/best-colleges': '/best-colleges-in-india',
    '/services': '/admission-counselling',
    '/mentorship': '/student-mentorship',
    '/about': '/about-us',
    '/contact': '/contact-us',
    '/exams/updates': '/entrance-exam-updates',
    '/exams': '/entrance-exams',
    '/streams': '/course-streams',
}
PUBLIC_PREFIXES = (
    ('/blog/', '/admission-guides/'),
    ('/get-pg/', '/student-accommodation/'),
    ('/exams/', '/entrance-exams/'),
    ('/streams/', '/course-streams/'),
    ('/services/', '/admission-counselling/'),
)
RESERVED_PUBLIC_ROOTS = {path.split('/')[1] for path in PUBLIC_PATHS.values()}


def canonical_path_for(path, explicit=None):
    if explicit:
        return explicit
    if path in PUBLIC_PATHS:
        return PUBLIC_PATHS[path]
    for source, target in PUBLIC_PREFIXES:
        if path.startswith(source):
            return target + path[len(source):]
    return path


def source_path_for(path):
    for source, target in PUBLIC_PATHS.items():
        if path == target:
            return source
    for source, target in PUBLIC_PREFIXES:
        if path.startswith(target):
            return source + path[len(target):]
    return path
