import { test,expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

test.beforeEach(async({page})=>{
 await page.route("**://www.googletagmanager.com/**",route=>route.fulfill({contentType:"application/javascript",body:""}));
 const now=new Date("2026-12-21T10:00:00Z");await page.clock.install({time:now});await page.clock.pauseAt(new Date(now.getTime()+1000));
});

for(const width of [320,768,1024,1440,1920]){
 test(`national directory and college navigation are usable at ${width}px`,async({page})=>{
  const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
  await page.setViewportSize({width,height:1000});await page.goto("/colleges");await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
  await expect(page.locator("[data-directory-card]")).toHaveCount(24);
  await expect(page.getByRole("search",{name:"Filter college directory"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  if(width>=900){
   await page.locator(".college-mega > summary").click();
   await expect(page.getByRole("tab",{name:"Streams",exact:true})).toBeVisible();
   await page.getByRole("tab",{name:"Streams",exact:true}).focus();await page.keyboard.press("ArrowDown");
   await expect(page.getByRole("tab",{name:"Top locations",exact:true})).toHaveAttribute("aria-selected","true");
   await expect(page.getByRole("tabpanel").getByRole("link",{name:/Chennai/})).toHaveCount(1);
   const bounds=await page.locator(".college-mega > div").boundingBox();expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width+1);
   await page.keyboard.press("Escape");await expect(page.locator(".college-mega")).toHaveJSProperty("open",false);
  }
  mkdirSync(".local/screenshots",{recursive:true});await page.screenshot({path:`.local/screenshots/national-directory-${width}.png`});
  expect(errors).toEqual([]);
 });
}

test("state, city and course collections show matching results and filtered URLs stay out of the index",async({page,request})=>{
 const catalog=await(await request.get("/api/public/directory/")).json();expect(catalog.count).toBeGreaterThan(1500);expect(catalog.programme_entries).toBeGreaterThan(29000);expect(catalog.facets.states).toHaveLength(36);
 await page.goto("/colleges/state/tamil-nadu");await expect(page.getByRole("heading",{level:1})).toHaveText("Colleges in Tamil Nadu");
 await expect(page.getByRole("combobox",{name:"State / UT"})).toBeDisabled();
 await page.getByRole("combobox",{name:"Course",exact:true}).selectOption("btech");await page.getByRole("button",{name:"Find colleges",exact:true}).click();
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
 await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href","https://aaocollege.com/colleges-in-tamil-nadu");
 const city=catalog.facets.cities.find((row:{slug:string;state_slug:string})=>row.slug==="chennai"&&row.state_slug==="tamil-nadu");
 await page.goto(city.path);await expect(page.getByRole("heading",{level:1})).toHaveText("Colleges in Chennai, Tamil Nadu");
 await expect(page.getByRole("navigation",{name:"College pages"})).toBeVisible();
 await page.goto("/courses/btech");await expect(page.getByRole("heading",{level:1})).toHaveText("B.Tech / BE courses & colleges");
 for(const path of ["/college-locations","/courses","/colleges/stream/engineering"]){expect((await page.goto(path))!.status()).toBe(200);await expect(page.getByRole("heading",{level:1})).toHaveCount(1);}
});

test("official programme prices retain the exact period, cohort and source",async({page})=>{
 await page.goto("/colleges/vit-vellore");await page.locator('label[for="college-view-courses"]').click();
 const course=page.locator("#college-courses article").filter({has:page.getByRole("heading",{name:"Bachelor of Technology - Computer Science and Engineering",exact:true})});
 await expect(course).toContainText("INR 1,95,000 - INR 4,90,000");await expect(course).toContainText("Per year");await expect(course).toContainText("2026-27");
 await expect(course.getByRole("link",{name:"Read institution fee source"})).toHaveAttribute("href","https://vit.ac.in/admission/ug/fee-structure");
 await page.getByRole("searchbox",{name:"Find a listed programme"}).fill("Computer Science and Engineering");
 await expect(course).toBeVisible();
 await page.screenshot({path:".local/screenshots/national-college-fees.png"});
});

test("comparison links restore selected colleges and match qualification examples",async({page,request})=>{
 const catalog=await(await request.get("/api/public/directory/?q=Bennett")).json();const bennett=catalog.results.find((row:{heading:string})=>row.heading.includes("Bennett"));expect(bennett).toBeTruthy();
 await page.goto(`/compare-colleges?selected=vit-vellore,${bennett.path.slice(1)}&degree=btech`);
 await expect(page.getByRole("table")).toBeVisible();await expect(page.getByRole("table")).toContainText("Vellore");await expect(page.getByRole("table")).toContainText("Bennett");
 await expect(page.getByRole("combobox",{name:"Compare qualification"})).toHaveValue("btech");
 await expect(page.getByRole("table")).toContainText("First year");await expect(page.getByRole("table")).toContainText("Per year");
 await page.getByRole("button",{name:/Remove.*Bennett/}).click();await expect(page).not.toHaveURL(/bennett/);
});

test("college and blog recommendations lead to existing published pages",async({page,request})=>{
 const pages=await(await request.get("/api/public/pages/")).json();
 const college=pages.find((row:{kind:string;heading:string})=>row.kind==="college"&&row.heading.includes("Bennett"));
 await page.goto(college.path);const research=page.getByRole("region",{name:"Related research and recommendations"});
 // The section's accessible landmark is provided by its label.
 await expect(research).toBeVisible();const links=await research.getByRole("link").evaluateAll(nodes=>nodes.map(node=>(node as HTMLAnchorElement).getAttribute("href")));
 expect(links.length).toBeGreaterThan(0);for(const href of links.slice(0,4))expect((await request.get(href!)).status()).toBe(200);
 const blog=pages.find((row:{kind:string;heading:string})=>row.kind==="blog"&&row.heading==="MBA Colleges in Greater Noida: Complete Guide for Management Aspirants");expect(blog).toBeTruthy();
 await page.goto(blog.path);await expect(page.getByRole("region",{name:"Related research and recommendations"})).toBeVisible();
 const collegeLinks=await page.locator("article a[href]").evaluateAll(nodes=>nodes.map(node=>(node as HTMLAnchorElement).getAttribute("href"))); expect(collegeLinks).toContain(college.path);
});

test("directory pages and college cards remain readable without JavaScript",async({browser,request})=>{
 const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();
 await page.goto("/colleges");await expect(page.locator("[data-directory-card]")).toHaveCount(24);
 await page.getByRole("navigation",{name:"College pages"}).getByRole("link",{name:"Next",exact:true}).click();await expect(page).toHaveURL(/page=2/);
 const sitemap=await(await request.get("/sitemap-locations-1.xml")).text();expect(sitemap).toContain("/colleges-in-chennai");
 const pagesSitemap=await(await request.get("/sitemap-pages-1.xml")).text();expect(pagesSitemap).toContain("https://aaocollege.com/compare-colleges</loc>");expect(pagesSitemap).not.toContain("/compare-colleges?");
 await context.close();
});
