import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./client";

afterEach(()=>vi.unstubAllGlobals());

describe("API client",()=>{
  it("returns parsed responses and reports server validation errors",async()=>{
    vi.stubGlobal("fetch",vi.fn()
      .mockResolvedValueOnce({ok:true,status:200,json:async()=>({id:1})})
      .mockResolvedValueOnce({ok:false,status:422,json:async()=>({detail:"Name is required"})}));
    await expect(api.get<{id:number}>("/organizations/1")).resolves.toEqual({id:1});
    await expect(api.post("/organizations",{})).rejects.toMatchObject({name:"ApiError",status:422,message:"Name is required"});
  });
});
