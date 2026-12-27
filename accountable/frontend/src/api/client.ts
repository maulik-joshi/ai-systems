const API="/api";
async function request(path:string,options:RequestInit={}){
  const response=await fetch(API+path,{...options,headers:{"Content-Type":"application/json",...options.headers}});
  if(!response.ok){
    let message="Request failed";
    try{const body=await response.json();message=typeof body.detail==="string"?body.detail:message}catch{}
    throw new Error(message);
  }
  return response.status===204?null:response.json();
}
export const api={
  get:(path:string)=>request(path),
  post:(path:string,body:any)=>request(path,{method:"POST",body:JSON.stringify(body)}),
  put:(path:string,body:any)=>request(path,{method:"PUT",body:JSON.stringify(body)}),
  delete:(path:string)=>request(path,{method:"DELETE"})
};
