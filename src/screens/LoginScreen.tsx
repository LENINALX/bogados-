import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Feather } from "@expo/vector-icons";
import { AppLoader } from "../components/AppLoader";
import { useAuth } from "../context/AuthContext";
import { colors } from "../theme";

export function LoginScreen() {
  const { signIn, error } = useAuth();
  const [email, setEmail] = useState("admin@demo.bogados");
  const [password, setPassword] = useState("demo1234");
  const [firm, setFirm] = useState("firma-demo");
  const [fieldErrors, setFieldErrors] = useState<{ firm?: string; email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  function updateField(field: keyof typeof fieldErrors, value: string, update: (value: string) => void) {
    update(value);
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }
  async function submit() {
    if (busy) return;
    const nextErrors: typeof fieldErrors = {};
    if (!firm.trim()) nextErrors.firm = "Ingresa el código de tu firma.";
    if (!email.trim()) nextErrors.email = "Ingresa tu email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = "Escribe un email válido.";
    if (!password) nextErrors.password = "Ingresa tu contraseña.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setBusy(true);
    try { await signIn(email, password, firm); } catch {} finally { setBusy(false); }
  }
  if (busy) return <AppLoader message="Validando el acceso de tu firma…" />;

  return <View style={s.page}><StatusBar style="light" />
    <View style={s.top}><View style={s.mark}><Feather name="feather" size={25} color={colors.surface} /></View><Text style={s.brand}>bogados</Text><Text style={s.tag}>El orden legal, en buenas manos.</Text><View style={s.rule} /><Text style={s.topNote}>TU DESPACHO, EN MOVIMIENTO</Text></View>
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}><ScrollView contentContainerStyle={s.formWrap} keyboardShouldPersistTaps="handled">
      <Text style={s.welcome}>Bienvenido de nuevo</Text><Text style={s.subtitle}>Entra en el despacho de tu firma.</Text>
      <View style={s.field}><Text style={s.label}>CÓDIGO DE FIRMA</Text><View style={[s.inputWrap,fieldErrors.firm&&s.inputInvalid]}><Feather name="briefcase" size={17} color={colors.faint} /><TextInput accessibilityLabel="Código de firma" value={firm} onChangeText={(value)=>updateField("firm",value,setFirm)} autoCapitalize="none" autoCorrect={false} placeholder="firma-demo" placeholderTextColor={colors.faint} style={s.input} returnKeyType="next" /></View>{fieldErrors.firm&&<Text style={s.fieldError}>{fieldErrors.firm}</Text>}</View>
      <View style={s.field}><Text style={s.label}>EMAIL</Text><View style={[s.inputWrap,fieldErrors.email&&s.inputInvalid]}><Feather name="mail" size={17} color={colors.faint} /><TextInput accessibilityLabel="Email" value={email} onChangeText={(value)=>updateField("email",value,setEmail)} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" placeholder="tu@email.com" placeholderTextColor={colors.faint} style={s.input} returnKeyType="next" /></View>{fieldErrors.email&&<Text style={s.fieldError}>{fieldErrors.email}</Text>}</View>
      <View style={s.field}><Text style={s.label}>CONTRASEÑA</Text><View style={[s.inputWrap,fieldErrors.password&&s.inputInvalid]}><Feather name="lock" size={17} color={colors.faint} /><TextInput accessibilityLabel="Contraseña" value={password} onChangeText={(value)=>updateField("password",value,setPassword)} secureTextEntry={!showPassword} autoComplete="current-password" placeholder="Tu contraseña" placeholderTextColor={colors.faint} style={s.input} returnKeyType="done" onSubmitEditing={submit} /><Pressable accessibilityRole="button" accessibilityLabel={showPassword?"Ocultar contraseña":"Mostrar contraseña"} onPress={() => setShowPassword(!showPassword)} hitSlop={10}><Feather name={showPassword ? "eye-off" : "eye"} size={17} color={colors.faint} /></Pressable></View>{fieldErrors.password&&<Text style={s.fieldError}>{fieldErrors.password}</Text>}</View>
      {error ? <View style={s.error}><Feather name="alert-circle" size={17} color={colors.clay} /><Text style={s.errorText}>{error}</Text></View> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} onPress={submit} disabled={busy} style={({ pressed }) => [s.button, pressed && s.pressed, busy && s.disabled]}><Text style={s.buttonText}>Entrar al despacho</Text><Feather name="arrow-right" size={18} color={colors.surface} /></Pressable>
      <View style={s.secure}><Feather name="shield" size={14} color={colors.faint} /><Text style={s.secureText}>Acceso seguro para tu firma</Text></View>
      <Text style={s.demo}>Demo local: admin@demo.bogados · demo1234</Text>
    </ScrollView></KeyboardAvoidingView>
  </View>;
}
const s = StyleSheet.create({ page:{flex:1,backgroundColor:colors.surface},flex:{flex:1},top:{backgroundColor:colors.rail,paddingTop:58,paddingBottom:35,paddingHorizontal:26,borderBottomLeftRadius:28,borderBottomRightRadius:28},mark:{width:46,height:46,borderRadius:14,backgroundColor:colors.pine,alignItems:"center",justifyContent:"center",marginBottom:15},brand:{color:colors.surface,fontSize:29,fontWeight:"700",letterSpacing:-1},tag:{color:"#C6C0B5",fontSize:14,marginTop:5},rule:{height:1,backgroundColor:"#38342E",marginTop:25,marginBottom:16},topNote:{color:"#D6917A",fontSize:10,fontWeight:"700",letterSpacing:2},formWrap:{paddingHorizontal:25,paddingTop:32,paddingBottom:35},welcome:{fontSize:27,fontWeight:"700",letterSpacing:-0.7,color:colors.ink},subtitle:{fontSize:14,color:colors.muted,marginTop:6,marginBottom:27},field:{marginBottom:17},label:{fontSize:10,fontWeight:"700",letterSpacing:1.2,color:colors.muted,marginBottom:8},inputWrap:{height:52,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,borderRadius:12,paddingHorizontal:14,flexDirection:"row",alignItems:"center",gap:11},inputInvalid:{borderColor:colors.clay},fieldError:{color:colors.clay,fontSize:12,marginTop:6,marginLeft:2},input:{flex:1,color:colors.ink,fontSize:15,paddingVertical:0},error:{flexDirection:"row",gap:8,alignItems:"flex-start",backgroundColor:colors.clayLight,padding:12,borderRadius:11,marginBottom:14},errorText:{color:colors.clay,flex:1,fontSize:13,lineHeight:18},button:{minHeight:54,borderRadius:13,backgroundColor:colors.pine,marginTop:3,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:10,paddingHorizontal:16},buttonText:{color:colors.surface,fontWeight:"700",fontSize:15},pressed:{opacity:0.86},disabled:{opacity:0.65},secure:{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7,marginTop:20},secureText:{fontSize:12,color:colors.muted},demo:{fontSize:11,color:colors.faint,textAlign:"center",marginTop:21}});
