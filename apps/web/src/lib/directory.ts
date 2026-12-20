import "server-only";
import { cache } from "react";
import type { DirectoryResult } from "./directory-types";

export const getDirectory = cache(async (path: string, query = ""): Promise<DirectoryResult> => {
  const params = new URLSearchParams(query);params.set("path",path);
  const response=await fetch(`${process.env.API_INTERNAL_URL || "http://127.0.0.1:8000"}/api/v1/public/directory/?${params}`,{cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error("The college directory is temporarily unavailable.");
  return response.json();
});

export function directoryQuery(params: Record<string,string|string[]|undefined>) {
  const query=new URLSearchParams();
  for(const key of ["q","state","city","stream","degree","type","page","selected"]){const value=params[key];if(typeof value==="string"&&value)query.set(key,value.slice(0,600));}
  return query.toString();
}
