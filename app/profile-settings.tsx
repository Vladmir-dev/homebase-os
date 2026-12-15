import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useApp } from "../context/AppContext";
import { api } from "../services/api";

const LANGUAGES = [
  { value: "english", label: "English" },
  { value: "luganda", label: "Luganda" },
  { value: "swahili", label: "Swahili" },
];

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const { userProfile, refreshProfile } = useApp();
  const [firstName, setFirstName] = useState(userProfile?.first_name || "");
  const [lastName, setLastName] = useState(userProfile?.last_name || "");
  const [phone, setPhone] = useState(userProfile?.phone_number || "");
  const [language, setLanguage] = useState(userProfile?.preferred_language || "english");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!userProfile);

  useEffect(() => {
    const load = async () => {
      try {
        const me: any = await api.getProfile();
        setFirstName(me?.first_name || "");
        setLastName(me?.last_name || "");
        setPhone(me?.phone_number || "");
        setLanguage(me?.preferred_language || "english");
      } catch (e) {
        // use context fallback
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (userProfile) {
      setFirstName((v: string) => v || userProfile.first_name || "");
      setLastName((v: string) => v || userProfile.last_name || "");
      setPhone((v: string) => v || userProfile.phone_number || "");
      setLanguage((v: string) => v || (userProfile as any).preferred_language || "english");
    }
  }, [userProfile]);

  const save = async () => {
    setSaving(true);
    try {
      await api.updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phone.trim() || null,
        preferred_language: language,
      });
      await refreshProfile?.();
      Alert.alert("Saved", "Your profile has been updated.");
    } catch (e: any) {
      Alert.alert("Update failed", e?.message || "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  const displayName = `${userProfile?.first_name || ""} ${userProfile?.last_name || ""}`.trim() || userProfile?.email || "User";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "U";
  const band = userProfile?.reliability_band || "fair";
  const score = userProfile?.reliability_score ?? 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1E293B" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Profile & Settings</Text>
          <Text style={styles.subtitle}>Manage your account details</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#2563EB" /></View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <View style={styles.profileCard}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.email}>{userProfile?.email || ""}</Text>
            <View style={styles.badgeRow}>
              <View style={[styles.badge, styles.badgeBlue]}>
                <Ionicons name={userProfile?.is_verified === false ? "time-outline" : "checkmark-circle"} size={13} color="#2563EB" />
                <Text style={styles.badgeBlueText}>{userProfile?.is_verified === false ? "Unverified" : "Verified"}</Text>
              </View>
              <View style={[styles.badge, styles.badgeSlate]}>
                <Text style={styles.badgeSlateText}>{band} trust</Text>
              </View>
            </View>
            <View style={styles.scoreBox}>
              <View style={styles.scoreRow}>
                <Text style={styles.scoreLabel}>Reliability score</Text>
                <Text style={styles.scoreValue}>{score}/100</Text>
              </View>
              <View style={styles.scoreTrack}>
                <View style={[styles.scoreFill, { width: `${Math.min(100, score)}%` }]} />
              </View>
              <Text style={styles.scoreHint}>{userProfile?.reliability_strikes ?? 0} unresolved strike(s)</Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Account details</Text>

            <Text style={styles.label}>First name</Text>
            <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} placeholder="First name" placeholderTextColor="#94A3B8" />

            <Text style={styles.label}>Last name</Text>
            <TextInput style={styles.input} value={lastName} onChangeText={setLastName} placeholder="Last name" placeholderTextColor="#94A3B8" />

            <Text style={styles.label}>Email</Text>
            <TextInput style={[styles.input, styles.inputDisabled]} value={userProfile?.email || ""} editable={false} />

            <Text style={styles.label}>Phone number</Text>
            <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="+256700000000" placeholderTextColor="#94A3B8" keyboardType="phone-pad" />

            <Text style={styles.label}>Preferred language</Text>
            <View style={styles.langRow}>
              {LANGUAGES.map((l) => {
                const active = language === l.value;
                return (
                  <TouchableOpacity key={l.value} style={[styles.langChip, active && styles.langChipActive]} onPress={() => setLanguage(l.value)}>
                    <Text style={[styles.langChipText, active && styles.langChipTextActive]}>{l.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>NIRA ID</Text>
            <TextInput style={[styles.input, styles.inputDisabled]} value={(userProfile as any)?.nira_id || "Not registered"} editable={false} />

            <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.7 }]} onPress={save} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Ionicons name="save-outline" size={18} color="#fff" />}
              <Text style={styles.saveBtnText}>{saving ? "Saving..." : "Save changes"}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: { paddingTop: 54, paddingHorizontal: 20, paddingBottom: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "800", color: "#1E293B" },
  subtitle: { fontSize: 12, color: "#64748B", marginTop: 2, fontWeight: "600" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  profileCard: { backgroundColor: "#fff", borderRadius: 16, padding: 20, alignItems: "center", borderWidth: 1, borderColor: "#E2E8F0", marginBottom: 16 },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: "#4F46E5", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "800" },
  name: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  email: { fontSize: 13, color: "#64748B", marginTop: 4 },
  badgeRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  badgeBlue: { backgroundColor: "#EFF6FF" },
  badgeBlueText: { color: "#2563EB", fontSize: 12, fontWeight: "700" },
  badgeSlate: { backgroundColor: "#F1F5F9" },
  badgeSlateText: { color: "#475569", fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
  scoreBox: { width: "100%", marginTop: 18, backgroundColor: "#F8FAFC", borderRadius: 12, padding: 14 },
  scoreRow: { flexDirection: "row", justifyContent: "space-between" },
  scoreLabel: { fontSize: 12, color: "#64748B" },
  scoreValue: { fontSize: 12, fontWeight: "800", color: "#334155" },
  scoreTrack: { height: 8, backgroundColor: "#E2E8F0", borderRadius: 999, marginTop: 8, overflow: "hidden" },
  scoreFill: { height: 8, backgroundColor: "#4F46E5", borderRadius: 999 },
  scoreHint: { marginTop: 8, fontSize: 12, color: "#64748B" },
  formCard: { backgroundColor: "#fff", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#E2E8F0" },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#0F172A", marginBottom: 8 },
  label: { fontSize: 13, fontWeight: "600", color: "#334155", marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: "#0F172A" },
  inputDisabled: { backgroundColor: "#F8FAFC", color: "#64748B" },
  langRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  langChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: "#CBD5E1", backgroundColor: "#fff" },
  langChipActive: { backgroundColor: "#2563EB", borderColor: "#2563EB" },
  langChipText: { color: "#334155", fontWeight: "600", fontSize: 13 },
  langChipTextActive: { color: "#fff" },
  saveBtn: { marginTop: 20, backgroundColor: "#2563EB", borderRadius: 10, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});
