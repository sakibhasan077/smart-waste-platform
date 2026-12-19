import { headers } from "next/headers";
import { auth } from "../auth";
import { redirect } from "next/navigation";

export const getServerSession = async () => {
    const session = await auth.api.getSession({
        headers: await headers()
    })
    return session;
};

export const getToken = async () => {
  const session = await getServerSession();
  if(!session || !session.session?.token){
    redirect("/unauthorized");
  }
  return session.session.token;
}

export const getFetch = async (api:string) => {
  const token = await getToken();
  return fetch(api, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
}

export const protectedMutation = async (api:string, method:string, data?: unknown) => {
  const token = await getToken();
  const res = await fetch(api, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });
  return res;
}

export const requiredRole = async (role:string) => {
  const session = await getServerSession();
  if(!session || session.user.role !== role){
    redirect("/unauthorized");
  }
}