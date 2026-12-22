import { test, expect } from "@playwright/test";

test.beforeEach(async ({page}) => {
  await page.route("**://www.googletagmanager.com/**",route=>route.fulfill({contentType:"application/javascript",body:""}));
  const now=new Date("2026-12-22T12:00:00Z");await page.clock.install({time:now});await page.clock.pauseAt(new Date(now.getTime()+1000));
});

test("college source and UUID URLs redirect directly to the clean canonical; city alias uses one campus page",async({page,request})=>{
  const old="/colleges/acet-aligarh-college-of-engineering-tech-1m9qingdeim4qw1h82wgkx0ac";
  const response=await request.get(old,{maxRedirects:0});expect(response.status()).toBe(308);expect(response.headers().location).toBe("/acet-aligarh-college-of-engineering-tech");
  const legacy=await request.get("/colleges/44da809f-33d4-425a-b1f8-61cdea49ef79",{maxRedirects:0});expect(legacy.status()).toBe(308);expect(legacy.headers().location).not.toContain("/colleges/");
  const final=await request.get(legacy.headers().location,{maxRedirects:0});expect(final.status()).toBe(200);
  await page.goto(old);await expect(page).toHaveURL(/\/acet-aligarh-college-of-engineering-tech$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href","https://aaocollege.com/acet-aligarh-college-of-engineering-tech");
  await page.getByRole("link",{name:/Campus location & visit planning/}).click();await expect(page).toHaveURL(/\/location$/);
  await expect(page.getByRole("heading",{level:1})).toContainText("ACET");
  await expect(page.getByRole("link",{name:"Search for this campus on Google Maps"})).toHaveAttribute("href",/^https:\/\/www.google.com\/maps\/search/);
  const alias=await request.get("/acet-aligarh-college-of-engineering-tech/aligarh",{maxRedirects:0});expect(alias.status()).toBe(308);expect(alias.headers().location).toBe("/acet-aligarh-college-of-engineering-tech/location");
});

test("legacy location pagination and campaign parameters survive the URL move",async({request})=>{
  const response=await request.get("/colleges/state/tamil-nadu?page=2&utm_source=student-test",{maxRedirects:0});expect(response.status()).toBe(308);
  const target=new URL(response.headers().location,"https://aaocollege.com");expect(target.pathname).toBe("/colleges-in-tamil-nadu");expect(target.searchParams.get("page")).toBe("2");expect(target.searchParams.get("utm_source")).toBe("student-test");
});

for(const width of [320,768,1024,1440]) test(`student resources and application checklist work at ${width}px`,async({page,request})=>{
  const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));await page.setViewportSize({width,height:1000});
  for(const path of ["/student-tools","/entrance-exam-results","/college-application-forms"]){
    expect((await page.goto(path))!.status()).toBe(200);await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href","https://aaocollege.com"+path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content","index, follow");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  }
  const list=page.getByRole("region",{name:"Application readiness checklist"});await list.getByRole("checkbox").first().check();await expect(list.getByRole("status")).toHaveText("1 of 7 steps checked");
  await list.getByRole("button",{name:"Reset checklist"}).click();await expect(list.getByRole("status")).toHaveText("0 of 7 steps checked");
  await page.screenshot({path:`.local/screenshots/student-applications-${width}.png`});expect(errors).toEqual([]);
  const sitemap=await(await request.get("/sitemap-colleges-1.xml")).text();expect(sitemap).toContain("https://aaocollege.com/acet-aligarh-college-of-engineering-tech</loc>");expect(sitemap).not.toContain("/colleges/acet-");
});
