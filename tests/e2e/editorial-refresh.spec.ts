import {test,expect} from "@playwright/test";
import {mkdirSync} from "node:fs";

test.beforeEach(async({page})=>{await page.route("**://www.googletagmanager.com/**",route=>route.fulfill({body:""}));const now=new Date("2026-12-21T04:00:00Z");await page.clock.install({time:now});await page.clock.pauseAt(new Date(now.getTime()+1000));mkdirSync(".local/screenshots",{recursive:true});});
for(const width of [900,1024,1440,1920]){
 test(`college menu groups are readable without horizontal overflow at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});await page.goto("/colleges");await page.locator(".college-mega > summary").click();
  for(const title of ["Streams","Top locations","Rankings & recognition","Compare & plan"]){
   await page.getByRole("tab",{name:title,exact:true}).click();const panel=page.getByRole("tabpanel");await expect(panel.getByRole("heading",{level:3,name:title,exact:true})).toBeVisible();
   const menu=page.locator(".college-mega > div");const bounds=await menu.boundingBox();expect(bounds!.width).toBeLessThanOrEqual(981);expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width+1);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   if(width===1440)await page.screenshot({path:`.local/screenshots/editorial-menu-${title.split(" ")[0].toLowerCase()}.png`});
  }
  await page.keyboard.press("Escape");await expect(page.locator(".college-mega")).toHaveJSProperty("open",false);
 });
}
for(const width of [320,390,768,1440,1920]){
 test(`news desk and journal have readable layouts at ${width}px`,async({page,request})=>{
  await page.setViewportSize({width,height:1000});const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));
  for(const path of ["/entrance-exam-updates","/admission-guides"]){
   expect((await page.goto(path))!.status()).toBe(200);await page.waitForLoadState("networkidle");await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await page.screenshot({path:`.local/screenshots/editorial-${path.includes("updates")?"news":"journal"}-${width}.png`});
  }
  const pages=await(await request.get("/api/public/pages/?kind=blog")).json();await page.goto(pages[0].path);await expect(page.locator("main header img")).toHaveCount(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:`.local/screenshots/editorial-article-${width}.png`});expect(errors).toEqual([]);
 });
}
test("news search filters real notices and retains links to official sources",async({page})=>{
 await page.goto("/entrance-exam-updates");const desk=page.getByRole("region",{name:"Search official exam notices"});await expect(desk.locator("ol li")).toHaveCount(1);
 const link=desk.locator("ol li h3 a");await expect(link).toHaveAttribute("href",/^https:\/\/jeeadv\.ac\.in/);
 await page.getByRole("searchbox",{name:"Search exam notices"}).fill("no-match-unique-term");await expect(desk.locator("ol li")).toHaveCount(0);await page.getByRole("button",{name:"Show all available notices"}).click();await expect(desk.locator("ol li")).toHaveCount(1);
});
