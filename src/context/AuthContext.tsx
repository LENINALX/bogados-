import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { getMe, login as apiLogin, User } from "../api/client";

type AuthValue = { token: string | null; user: User | null; loading: boolean; error: string | null; signIn: (email: string, password: string, firm: string) => Promise<void>; signOut: () => Promise<void>; refreshUser: () => Promise<void> };
const AuthContext = createContext<AuthValue | null>(null);
const TOKEN_KEY = "bogados.jwt";
const USER_KEY = "bogados.user";
export function AuthProvider({ children }: React.PropsWithChildren) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { (async () => {
    try { const [savedToken, savedUser] = await Promise.all([AsyncStorage.getItem(TOKEN_KEY), AsyncStorage.getItem(USER_KEY)]); if (savedToken && savedUser) { setToken(savedToken); setUser(JSON.parse(savedUser)); try { const fresh = await getMe(savedToken); setUser(fresh); await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh)); } catch { await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]); setToken(null); setUser(null); } } }
    finally { setLoading(false); }
  })(); }, []);
  async function signIn(email: string, password: string, firm: string) {
    setError(null);
    try { const result = await apiLogin(email, password, firm); await AsyncStorage.multiSet([[TOKEN_KEY, result.accessToken], [USER_KEY, JSON.stringify(result.user)]]); setToken(result.accessToken); setUser(result.user); }
    catch (e) { const message = e instanceof Error ? e.message : "No se pudo iniciar sesión."; setError(e instanceof Error && "status" in e && e.status === 401 ? "El código de firma, email o contraseña no son correctos." : message); throw e; }
  }
  async function signOut() { await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]); setToken(null); setUser(null); setError(null); }
  async function refreshUser() { if (!token) return; const fresh = await getMe(token); setUser(fresh); await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh)); }
  return <AuthContext.Provider value={{ token, user, loading, error, signIn, signOut, refreshUser }}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error("useAuth requiere AuthProvider"); return value; }
