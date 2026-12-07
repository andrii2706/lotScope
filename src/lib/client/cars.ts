"use client";

import { useEffect, useState } from "react";
import { MAKES, modelsFor } from "../shared/cars.ts";
import type { CarListResponse } from "@/types/cars";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const lists = new Map<string, Promise<string[]>>();

function load(url: string): Promise<string[]> {
  const hit = lists.get(url);
  if (hit) return hit;
  const job = fetch(url)
    .then((r) => (r.ok ? (r.json() as Promise<CarListResponse>) : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((d) => (Array.isArray(d.list) ? d.list : []))
    .catch((error) => {
      console.error("[LotScope] car list", url, error);
      lists.delete(url);
      return [] as string[];
    });
  lists.set(url, job);
  return job;
}

export function useMakes(): string[] {
  const [makes, setMakes] = useState<string[]>(MAKES);
  useEffect(() => {
    let alive = true;
    void load("/api/cars/makes").then((list) => alive && list.length > 0 && setMakes(list));
    return () => {
      alive = false;
    };
  }, []);
  return makes;
}

export function useModels(make: string, makes: string[], yearFrom = 0, yearTo = 0): string[] {
  const known = makes.find((m) => norm(m) === norm(make)) ?? "";
  const url = known ? `/api/cars/models?make=${encodeURIComponent(known)}&from=${yearFrom || ""}&to=${yearTo || ""}` : "";
  const [loaded, setLoaded] = useState<{ url: string; list: string[] }>({ url: "", list: [] });
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const timer = setTimeout(() => {
      void load(url).then((list) => alive && setLoaded({ url, list }));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [url]);
  if (url && loaded.url === url && loaded.list.length > 0) return loaded.list;
  return modelsFor(make);
}
