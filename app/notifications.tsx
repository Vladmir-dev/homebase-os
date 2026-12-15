import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { api } from "../services/api";

type Notification = {
  id: number;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
};

const TYPE_ICONS: Record<string, React.ComponentProps<typeof Ionicons>["name"]> = {
  info: "information-circle-outline",
  success: "checkmark-circle-outline",
  warning: "warning-outline",
  error: "alert-circle-outline",
  payment: "card-outline",
  booking: "calendar-outline",
  maintenance: "construct-outline",
  evidence: "shield-checkmark-outline",
};

const TYPE_COLORS: Record<string, string> = {
  info: "#2563EB",
  success: "#16A34A",
  warning: "#D97706",
  error: "#DC2626",
  payment: "#4F46E5",
  booking: "#7C3AED",
  maintenance: "#EA580C",
  evidence: "#0D9488",
};

const timeAgo = (value?: string) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};

export default function NotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await api.getNotifications();
      const list = Array.isArray(data) ? data : data?.results || [];
      setItems(list);
    } catch (e) {
      console.warn("Failed to load notifications:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (n: Notification) => {
    if (n.is_read) return;
    try {
      await api.markNotificationRead(n.id);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    } catch (e) {
      console.warn("mark read failed", e);
    }
  };

  const markAll = async () => {
    try {
      await api.markAllNotificationsRead();
      setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    } catch (e) {
      console.warn("mark all read failed", e);
    }
  };

  const unread = items.filter((n) => !n.is_read).length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#1E293B" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>
            {unread ? `${unread} unread notification${unread === 1 ? "" : "s"}` : "You're all caught up"}
          </Text>
        </View>
        <TouchableOpacity style={[styles.markAllBtn, !unread && { opacity: 0.5 }]} onPress={markAll} disabled={!unread}>
          <Ionicons name="checkmark-done-outline" size={18} color="#2563EB" />
          <Text style={styles.markAllText}>Mark all</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#2563EB" />}
        >
          {items.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="notifications-off-outline" size={42} color="#94A3B8" />
              <Text style={styles.emptyTitle}>No notifications</Text>
              <Text style={styles.emptyText}>System alerts and updates will appear here.</Text>
            </View>
          ) : (
            items.map((n) => {
              const color = TYPE_COLORS[n.notification_type] || "#2563EB";
              const icon = TYPE_ICONS[n.notification_type] || "notifications-outline";
              return (
                <TouchableOpacity
                  key={n.id}
                  style={[styles.card, !n.is_read && styles.cardUnread]}
                  onPress={() => markRead(n)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.typeIcon, { backgroundColor: `${color}15` }]}>
                    <Ionicons name={icon} size={20} color={color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.row}>
                      <Text style={[styles.cardTitle, !n.is_read && styles.cardTitleUnread]} numberOfLines={1}>
                        {n.title}
                      </Text>
                      {!n.is_read && <View style={styles.dot} />}
                    </View>
                    <Text style={styles.cardMsg}>{n.message}</Text>
                    <Text style={styles.cardMeta}>
                      {(n.notification_type || "info").replace(/_/g, " ")} · {timeAgo(n.created_at)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    paddingTop: 54, paddingHorizontal: 20, paddingBottom: 14,
    flexDirection: "row", alignItems: "center", gap: 12,
  },
  iconBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: "#fff",
    alignItems: "center", justifyContent: "center",
  },
  title: { fontSize: 24, fontWeight: "800", color: "#1E293B" },
  subtitle: { fontSize: 12, color: "#64748B", marginTop: 2, fontWeight: "600" },
  markAllBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: "#EFF6FF", borderRadius: 8 },
  markAllText: { color: "#2563EB", fontWeight: "700", fontSize: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 10, color: "#2563EB", fontWeight: "700" },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  empty: { alignItems: "center", paddingVertical: 60, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: "#334155" },
  emptyText: { fontSize: 13, color: "#64748B", textAlign: "center" },
  card: {
    flexDirection: "row", gap: 12, backgroundColor: "#fff", borderRadius: 12, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: "#E2E8F0",
  },
  cardUnread: { backgroundColor: "#F8FBFF", borderColor: "#BFDBFE" },
  typeIcon: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: "600", color: "#334155" },
  cardTitleUnread: { fontWeight: "800", color: "#0F172A" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#2563EB" },
  cardMsg: { fontSize: 13, color: "#64748B", marginTop: 4, lineHeight: 18 },
  cardMeta: { fontSize: 11, color: "#94A3B8", marginTop: 6, textTransform: "capitalize" },
});
