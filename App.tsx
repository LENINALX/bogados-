import React, { useCallback, useEffect, useState } from "react";
import { SafeAreaView, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import { getAppointments, getCases, getPortalCases, getStats, getCase, getPortalCase, Appointment, CaseItem, DashboardStats, ApiError } from "./src/api/client";
import { AppLoader } from "./src/components/AppLoader";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { LoginScreen } from "./src/screens/LoginScreen";
import { CaseDetail, MainScreen, Tab } from "./src/screens/MainScreen";

function AppContent() {
 const { token, user, loading:authLoading }=useAuth(); const [tab,setTab]=useState<Tab>("inicio"); const [loading,setLoading]=useState(false); const [refreshing,setRefreshing]=useState(false); const [error,setError]=useState<string|null>(null); const [stats,setStats]=useState<DashboardStats|null>(null); const [cases,setCases]=useState<CaseItem[]>([]); const [appointments,setAppointments]=useState<Appointment[]>([]); const [selected,setSelected]=useState<(CaseItem&{notes?:{id:string;content:string;author?:{name:string}}[]})|null>(null);
 const isClient=user?.role==="CLIENTE";
 const reload=useCallback(async()=>{if(!token||!user)return;setError(null);setRefreshing(true);try{const results=await Promise.allSettled([isClient?getPortalCases(token):getCases(token),getAppointments(token),isClient?Promise.resolve(null):getStats(token)]);const [caseResult,appointmentResult,statsResult]=results;if(caseResult.status==="fulfilled")setCases(Array.isArray(caseResult.value)?caseResult.value:caseResult.value.items);else throw caseResult.reason;if(appointmentResult.status==="fulfilled")setAppointments(appointmentResult.value);else throw appointmentResult.reason;if(statsResult.status==="fulfilled"&&statsResult.value)setStats(statsResult.value);else if(statsResult.status==="rejected")throw statsResult.reason;}catch(e){setError(e instanceof Error?e.message:"No se pudieron cargar tus datos.");if(e instanceof ApiError&&e.status===401){/* El token se vuelve a validar al recuperar la sesión. */}}finally{setRefreshing(false);setLoading(false);}},[token,user,isClient]);
 useEffect(()=>{if(token){setLoading(true);void reload();}},[token,reload]);
 async function openCase(item:CaseItem){if(!token)return;setSelected({...item});try{setSelected(isClient?await getPortalCase(token,item.id):await getCase(token,item.id));}catch(e){setError(e instanceof Error?e.message:"No se pudo abrir el expediente.");}}
 if(authLoading)return <AppLoader/>;
 if(!token)return <LoginScreen/>;
 return <SafeAreaView style={s.safe}><StatusBar style="dark"/>{selected?<CaseDetail item={selected} onBack={()=>setSelected(null)}/>:<MainScreen tab={tab} setTab={setTab} loading={loading} refreshing={refreshing} error={error} stats={stats} cases={cases} appointments={appointments} reload={()=>void reload()} openCase={openCase}/>}</SafeAreaView>;
}
export default function App(){return <AuthProvider><AppContent/></AuthProvider>}
const s=StyleSheet.create({safe:{flex:1}});
