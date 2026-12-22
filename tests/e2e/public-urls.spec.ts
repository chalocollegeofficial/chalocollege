import { test, expect } from "@playwright/test";

test("descriptive tool and section URLs preserve old links and campaign parameters", async ({ request }) => {
  test.setTimeout(90_000);
  const mappings = [
    ["/emi-calculator", "/education-loan-emi-calculator"],
    ["/results", "/entrance-exam-results"],
    ["/application-forms", "/college-application-forms"],
    ["/blog", "/admission-guides"],
    ["/get-pg", "/student-accommodation"],
    ["/register-pg", "/list-student-accommodation"],
    ["/locations", "/college-locations"],
    ["/best-colleges", "/best-colleges-in-india"],
    ["/services", "/admission-counselling"],
    ["/mentorship", "/student-mentorship"],
    ["/about", "/about-us"],
    ["/contact", "/contact-us"],
    ["/exams/updates", "/entrance-exam-updates"],
    ["/exams", "/entrance-exams"],
    ["/streams", "/course-streams"],
  ];
  for (const [source, target] of mappings) {
    const redirect = await request.get(source + "?utm_source=student&page=2", { maxRedirects: 0 });
    expect(redirect.status(), source).toBe(308);
    expect(redirect.headers().location, source).toBe(target + "?utm_source=student&page=2");
    const destination = await request.get(target, { maxRedirects: 0 });
    expect(destination.status(), target).toBe(200);
    expect(await destination.text()).toContain(`href="https://aaocollege.com${target}"`);
  }
});

test("article and accommodation links have readable slugs and one canonical destination", async ({ request, page }) => {
  const pages = await (await request.get('/api/public/pages/')).json();
  for (const [kind, prefix] of [['blog', '/admission-guides/'], ['pg', '/student-accommodation/']]) {
    const record = pages.find((item: { kind: string }) => item.kind === kind);
    expect(record.path).toMatch(new RegExp('^' + prefix));
    expect(record.path.slice(prefix.length)).not.toContain('/');
    expect(record.path).not.toMatch(/[a-f0-9]{8}-[a-f0-9]{4}-/);
    await page.goto(record.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(record.heading);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://aaocollege.com' + record.path);
  }
});
