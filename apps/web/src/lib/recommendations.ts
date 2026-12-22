import type { ContentPage,PageSummary } from "./types";

const stop=new Set("the and for with your from this that about india college colleges university institute courses course admission admissions fees guide information of in to an a best top listed programme programmes application applications".split(" "));
function words(value:string){return new Set(value.toLowerCase().replace(/[^a-z0-9]+/g," ").split(/\s+/).filter(word=>word.length>2&&!stop.has(word)));}
const subjects:[RegExp,string][]=[[/b\.?tech|engineering|jee|technology/i,"engineering"],[/\bmba\b|\bbba\b|management|business/i,"management"],[/neet|mbbs|dental|medical|nursing/i,"medical"],[/pharma/i,"pharmacy"],[/computer|\bbca\b|\bmca\b|software/i,"computing"],[/\bllb\b|\bllm\b|law|clat/i,"law"],[/commerce|\bbcom\b|\bmcom\b/i,"commerce"],[/design|fashion|architecture/i,"design"]];
function signals(value:string){return new Set(subjects.filter(([pattern])=>pattern.test(value)).map(([,name])=>name));}
export function recommendations(page:ContentPage,pages:PageSummary[],kinds:string[],limit=4){
 const programmes=page.college_data?.directory?.programmes;
 const sourceText=[page.heading,page.description,...(programmes?.length?programmes:page.college_data?.courses||[]).map(row=>row.name),...(page.college_data?.directory?.stream_slugs||[])].join(" ");
 const terms=words(sourceText);const topics=signals(sourceText);const sourceCity=page.college_data?.city||"";const sourceState=page.college_data?.state||"";
 return pages.filter(row=>row.path!==page.path&&kinds.includes(row.kind)).map(row=>{const text=`${row.heading} ${row.description} ${row.city||""} ${(row.degree_slugs||[]).join(" ")} ${(row.stream_slugs||[]).join(" ")}`;const candidates=words(text);let score=[...terms].filter(word=>candidates.has(word)).length;const candidateTopics=signals(text);score+=[...topics].filter(topic=>candidateTopics.has(topic)).length*5;if(sourceCity&&row.city===sourceCity)score+=8;else if(sourceState&&row.state===sourceState)score+=3;if(row.city&&sourceText.toLowerCase().includes(row.city.toLowerCase()))score+=5;return {row,score};}).filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.row.heading.localeCompare(b.row.heading)).slice(0,limit).map(item=>item.row);
}
