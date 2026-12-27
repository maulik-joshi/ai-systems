import { describe,it,expect } from "vitest";

function usd(cents:number){return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(cents/100)}
describe("USD formatting",()=>{
  it("formats integer cents as dollars",()=>{expect(usd(230000000)).toBe("$2,300,000")});
});
