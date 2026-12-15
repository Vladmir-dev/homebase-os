import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useApp } from "../../context/AppContext";
import { api } from "../../services/api";

interface WorkspaceProps {
  role: "OWNER" | "TENANT" | string;
  assetId: string;
}

export default function PortfolioWorkspace({ role, assetId }: WorkspaceProps) {
  const { activeAsset, createMaintenanceRequest, userProfile } = useApp();
  const router = useRouter();
  const isOwner = role === "OWNER";
  const isTenant = role === "TENANT";
  const [loading, setLoading] = useState(true);
  const [leases, setLeases] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [maintenanceList, setMaintenanceList] = useState<any[]>([]);
  const [utilityReadings, setUtilityReadings] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any>(null);
  const [generatingReport, setGeneratingReport] = useState<string | null>(null);
  const [utilityType, setUtilityType] = useState<"yaka" | "nwsc">("yaka");
  const [utilityValue, setUtilityValue] = useState("");
  const [submittingUtility, setSubmittingUtility] = useState(false);
  const [showLeaseModal, setShowLeaseModal] = useState(false);
  const [leaseTenantId, setLeaseTenantId] = useState("");
  const [leaseStart, setLeaseStart] = useState("");
  const [leaseEnd, setLeaseEnd] = useState("");
  const [leaseRent, setLeaseRent] = useState("");
  const [leaseDeposit, setLeaseDeposit] = useState("");
  const [leaseTerms, setLeaseTerms] = useState("");
  const [editingLease, setEditingLease] = useState<any | null>(null);
  const [submittingLease, setSubmittingLease] = useState(false);
  const [previewTenantView, setPreviewTenantView] = useState(false);

  // Maintenance Modal state
  const [showMaintModal, setShowMaintModal] = useState(false);
  const [maintTitle, setMaintTitle] = useState("");
  const [maintDesc, setMaintDesc] = useState("");
  const [submittingMaint, setSubmittingMaint] = useState(false);

  // Rental chat state
  const [chatTarget, setChatTarget] = useState<{
    kind: "lease" | "maintenance";
    id: number | string;
    title: string;
  } | null>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatText, setChatText] = useState("");
  const [chatSending, setChatSending] = useState(false);

  const loadChatMessages = async (target: typeof chatTarget) => {
    if (!target) return;
    setChatLoading(true);
    try {
      const data =
        target.kind === "lease"
          ? await api.getLeaseMessages(target.id)
          : await api.getMaintenanceMessages(target.id);
      setChatMessages(Array.isArray(data) ? data : data.results || []);
    } catch (err: any) {
      console.warn("Failed loading chat:", err?.message);
    } finally {
      setChatLoading(false);
    }
  };

  const openChat = (
    kind: "lease" | "maintenance",
    id: number | string,
    title: string,
  ) => {
    const target = { kind, id, title };
    setChatTarget(target);
    setChatText("");
    loadChatMessages(target);
  };

  const handleSendChat = async () => {
    if (!chatTarget || !chatText.trim()) return;
    setChatSending(true);
    try {
      const data =
        chatTarget.kind === "lease"
          ? await api.sendLeaseMessage(chatTarget.id, chatText.trim())
          : await api.sendMaintenanceMessage(chatTarget.id, chatText.trim());
      setChatMessages(Array.isArray(data) ? data : data.results || []);
      setChatText("");
    } catch (err: any) {
      Alert.alert("Message Failed", err?.message || "Could not send message.");
    } finally {
      setChatSending(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [leasesData, paymentsData, maintData, utilityData, reportData] =
        await Promise.all([
          api.getLeases().catch(() => []),
          api.getRentPayments().catch(() => []),
          api.getMaintenanceRequests().catch(() => []),
          api.getUtilityReadings().catch(() => []),
          api.getReports().catch(() => []),
        ]);
      if (Array.isArray(leasesData)) setLeases(leasesData);
      if (Array.isArray(paymentsData)) setPayments(paymentsData);
      if (Array.isArray(maintData)) setMaintenanceList(maintData);
      if (Array.isArray(utilityData)) setUtilityReadings(utilityData);
      if (Array.isArray(reportData)) setReports(reportData);
      if (activeAsset?.backendId) {
        const ledgerData = await api
          .getLedgerByAsset(activeAsset.backendId)
          .catch(() => null);
        if (ledgerData) setLedger(ledgerData);
      }
    } catch (e) {
      console.warn("Failed loading rental workspace data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [assetId]);

  const handleCreateMaintenance = async () => {
    if (!maintTitle.trim() || !maintDesc.trim()) {
      Alert.alert(
        "Missing Fields",
        "Please enter a title and description for your maintenance request.",
      );
      return;
    }
    setSubmittingMaint(true);
    try {
      await createMaintenanceRequest(maintTitle.trim(), maintDesc.trim());
      Alert.alert(
        "Success",
        "Maintenance request submitted to property management!",
      );
      setShowMaintModal(false);
      setMaintTitle("");
      setMaintDesc("");
      loadData();
    } catch (err: any) {
      Alert.alert(
        "Error",
        err.message || "Failed submitting maintenance request.",
      );
    } finally {
      setSubmittingMaint(false);
    }
  };

  const handleCreateLease = async () => {
    if (!activeAsset?.backendId) {
      Alert.alert(
        "Asset Required",
        "Please select an asset before creating a lease.",
      );
      return;
    }
    if (
      !leaseTenantId.trim() ||
      !leaseStart.trim() ||
      !leaseEnd.trim() ||
      !leaseRent.trim()
    ) {
      Alert.alert(
        "Missing Fields",
        "Please provide tenant ID, dates, and rent amount.",
      );
      return;
    }
    setSubmittingLease(true);
    try {
      if (editingLease) {
        const payload = {
          asset: activeAsset.backendId,
          tenant: editingLease.tenant,
          start_date: leaseStart,
          end_date: leaseEnd,
          monthly_rent: parseFloat(leaseRent),
          deposit_amount: leaseDeposit.trim() ? parseFloat(leaseDeposit) : 0,
          currency: "UGX",
          terms: leaseTerms.trim(),
        };
        await api.updateLease(editingLease.id, payload);
        Alert.alert("Updated", "Lease was updated successfully.");
      } else {
        await api.createLeaseByEmail({
          asset: activeAsset.backendId,
          tenant_email: leaseTenantId.trim().toLowerCase(),
          start_date: leaseStart,
          end_date: leaseEnd,
          monthly_rent: parseFloat(leaseRent),
          deposit_amount: leaseDeposit.trim() ? parseFloat(leaseDeposit) : 0,
          currency: "UGX",
          terms: leaseTerms.trim(),
          activate: true,
        });
        Alert.alert(
          "Lease Created & Activated",
          "The tenant has been granted access. They will see this unit when they log in.",
        );
      }
      setShowLeaseModal(false);
      setEditingLease(null);
      setLeaseTenantId("");
      setLeaseStart("");
      setLeaseEnd("");
      setLeaseRent("");
      setLeaseDeposit("");
      setLeaseTerms("");
      loadData();
    } catch (error: any) {
      Alert.alert("Lease Error", error.message || "Could not save lease.");
    } finally {
      setSubmittingLease(false);
    }
  };

  const handleEditLease = (lease: any) => {
    setEditingLease(lease);
    setShowLeaseModal(true);
    setLeaseTenantId(lease.tenant_email || String(lease.tenant || ""));
    setLeaseStart(lease.start_date || "");
    setLeaseEnd(lease.end_date || "");
    setLeaseRent(String(lease.monthly_rent || ""));
    setLeaseDeposit(String(lease.deposit_amount || ""));
    setLeaseTerms(lease.terms || "");
  };

  const handleActivateLease = async (lease: any) => {
    try {
      await api.activateLease(lease.id);
      Alert.alert(
        "Activated",
        "Lease is now active. The tenant now has role-scoped access to this unit.",
      );
      loadData();
    } catch (error: any) {
      Alert.alert(
        "Activation Failed",
        error.message || "Could not activate lease.",
      );
    }
  };

  const handleTerminateLease = async (lease: any) => {
    try {
      await api.terminateLease(lease.id);
      Alert.alert("Terminated", "Lease has been terminated.");
      loadData();
    } catch (error: any) {
      Alert.alert(
        "Termination Failed",
        error.message || "Could not terminate lease.",
      );
    }
  };

  const handlePushPaymentPrompt = async (
    tenantEmail: string,
    amount: number,
    leaseId?: number,
  ) => {
    if (!leaseId) {
      Alert.alert("Payment Failed", "No active lease found for this payment.");
      return;
    }

    try {
      // DEMO: do exactly what the admin portal does — create a RentPayment
      // record directly via POST /rent-payments/. This really hits the backend
      // DB so the admin panel picks it up; no payment gateway is involved.
      //
      // --- REAL IMPLEMENTATION (restore when gateway is ready) ---
      // const init = await api.initializePayment({
      //   amount: Math.round(amount),
      //   currency: "UGX",
      //   payment_method: "mobile_money",
      //   phone_number: userProfile?.phone_number || "+256700111222",
      //   description: `Rent payment for ${tenantEmail}`,
      //   asset_id: activeAsset?.backendId,
      //   transaction_type: "rent",
      //   metadata: { lease_id: leaseId },
      // });
      // await api.checkPaymentStatus(init.payment_id);
      // await api.verifyPayment(init.payment_id);
      // -----------------------------------------------------------
      const now = new Date();
      const period_month = now.getMonth() + 1;
      const period_year = now.getFullYear();
      const periodLabel = now.toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      });

      // Idempotent demo: the backend enforces one RentPayment per
      // lease/month/year, so don't POST a duplicate.
      const existing = payments.find(
        (p: any) =>
          Number(p.lease) === Number(leaseId) &&
          Number(p.period_month) === period_month &&
          Number(p.period_year) === period_year,
      );
      if (existing) {
        Alert.alert(
          "Already Recorded",
          `RentPayment #${existing.id} for ${tenantEmail} (${periodLabel}) is already in the backend with status "${existing.status || "pending"}". No duplicate was created.`,
        );
        return;
      }

      const res: any = await api.createRentPayment({
        lease: leaseId, // backend field is `lease` (admin uses this too)
        amount: Math.round(amount),
        period_month,
        period_year,
      });

      // Refresh lease statement/payments so the tenant sees it too.
      await loadData();
      Alert.alert(
        "Demo: Rent Payment Recorded",
        `Simulated rent payment of UGX ${Math.round(amount).toLocaleString()} for ${tenantEmail} was recorded in the backend (no real money charged).${res?.id ? `\n\nRentPayment #${res.id} is visible in the admin panel.` : ""}`,
      );
    } catch (e: any) {
      const msg = String(e?.message || "");
      // DRF's UniqueTogetherValidator message doesn't include "already exists".
      if (/already exists|unique set|unique together/i.test(msg)) {
        await loadData();
        Alert.alert(
          "Already Recorded",
          `A rent payment for ${tenantEmail} is already recorded for this period in the backend. No duplicate was created.`,
        );
      } else {
        Alert.alert(
          "Payment Failed",
          msg || "Could not record simulated rent payment.",
        );
      }
    }
  };

  const handleGenerateReport = async (
    reportType: "tax" | "rental_portfolio" | "utility",
  ) => {
    setGeneratingReport(reportType);
    try {
      const titles = {
        tax: "URA Rental Tax Estimate",
        rental_portfolio: "Portfolio Legal Notice Pack",
        utility: "Utility Reconciliation Report",
      };
      await api.createReport({
        asset_id: activeAsset?.backendId,
        report_type: reportType,
        title: titles[reportType],
        parameters: {
          asset_name: activeAsset?.name,
          generated_from: "portfolio_workspace",
        },
      });
      Alert.alert("Report Ready", `${titles[reportType]} has been generated.`);
      loadData();
    } catch (error: any) {
      Alert.alert(
        "Report Failed",
        error.message || "Could not generate report.",
      );
    } finally {
      setGeneratingReport(null);
    }
  };

  const handleUtilityReading = async () => {
    if (!activeAsset?.backendId) {
      Alert.alert(
        "Select Asset",
        "Choose a rental asset before adding a reading.",
      );
      return;
    }
    const numericValue = Number(utilityValue);
    if (!numericValue || numericValue <= 0) {
      Alert.alert("Invalid Reading", "Enter a positive meter reading value.");
      return;
    }

    setSubmittingUtility(true);
    try {
      await api.createUtilityReading({
        asset: activeAsset.backendId,
        utility_type: utilityType,
        reading_value: numericValue,
        reading_date: new Date().toISOString().slice(0, 10),
      });
      setUtilityValue("");
      loadData();
    } catch (error: any) {
      Alert.alert(
        "Reading Failed",
        error.message || "Could not save utility reading.",
      );
    } finally {
      setSubmittingUtility(false);
    }
  };

  const renderChatModal = () => (
    <Modal
      visible={!!chatTarget}
      transparent
      animationType="slide"
      onRequestClose={() => setChatTarget(null)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.chatCard}>
          <View style={styles.chatHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {chatTarget?.title || "Messages"}
              </Text>
              <Text style={styles.chatSubtitle}>
                {chatTarget?.kind === "maintenance"
                  ? "Maintenance thread"
                  : "Lease thread"}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setChatTarget(null)}>
              <Ionicons name="close" size={24} color="#1E293B" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.chatScroll}
            contentContainerStyle={{ paddingVertical: 8 }}
            showsVerticalScrollIndicator={false}
          >
            {chatLoading ? (
              <ActivityIndicator color="#2563EB" style={{ marginTop: 20 }} />
            ) : chatMessages.length === 0 ? (
              <Text style={styles.chatEmpty}>
                No messages yet. Start the conversation.
              </Text>
            ) : (
              chatMessages.map((m: any) => {
                const mine =
                  !!userProfile?.email &&
                  m.sender_email === userProfile.email;
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.chatBubble,
                      mine ? styles.chatBubbleMine : styles.chatBubbleTheirs,
                    ]}
                  >
                    {!mine && (
                      <Text style={styles.chatSender}>
                        {m.sender_name || m.sender_email || "User"}
                      </Text>
                    )}
                    <Text
                      style={
                        mine ? styles.chatTextMine : styles.chatTextTheirs
                      }
                    >
                      {m.body}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.chatInputRow}>
            <TextInput
              style={styles.chatInput}
              value={chatText}
              onChangeText={setChatText}
              placeholder="Type a message..."
              placeholderTextColor="#94A3B8"
              multiline
            />
            <TouchableOpacity
              style={styles.chatSend}
              onPress={handleSendChat}
              disabled={chatSending || !chatText.trim()}
            >
              {chatSending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="send" size={18} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Syncing Portfolio Ledger...</Text>
      </View>
    );
  }

  // LANDLORD VIEW
  if (isOwner && !previewTenantView) {
    const activeLeases = leases.filter(
      (l) => l.status === "active" || l.status === "pending_signature",
    );
    const ledgerEntries = Array.isArray(ledger?.entries) ? ledger.entries : [];
    const ledgerBalance = Number(ledger?.running_balance ?? 0) || 0;
    const yieldCollected = Number(ledger?.total_credit ?? 0) || 0;
    const totalExposure = activeLeases.reduce(
      (sum, l) => sum + (parseFloat(l.monthly_rent) || 0),
      0,
    );
    const latestReadings = utilityReadings.filter(
      (reading) =>
        !activeAsset?.backendId || reading.asset === activeAsset.backendId,
    );
    const sameUtilityReadings = latestReadings.filter(
      (reading) => reading.utility_type === utilityType,
    );
    const previousReading = sameUtilityReadings[1];
    const latestReading = sameUtilityReadings[0];
    const spikePercent =
      previousReading && latestReading
        ? Math.round(
            ((Number(latestReading.reading_value) -
              Number(previousReading.reading_value)) /
              Math.max(Number(previousReading.reading_value), 1)) *
              100,
          )
        : 0;
    const hasSpike = spikePercent >= 30;

    return (
      <View style={styles.container}>
        <View style={styles.portfolioSummaryGrid}>
          <View style={styles.summaryMiniCard}>
            <Text style={styles.summaryLabel}>Ledger Balance</Text>
            <Text style={[styles.summaryValue, { color: "#2563EB" }]}>
              UGX {ledgerBalance.toLocaleString()}
            </Text>
            <Text style={styles.summarySubtext}>Escrow-Custodied Balance</Text>
          </View>

          <View style={styles.summaryMiniCard}>
            <Text style={styles.summaryLabel}>Yield Collected</Text>
            <Text style={[styles.summaryValue, { color: "#2563EB" }]}>
              UGX {yieldCollected.toLocaleString()}
            </Text>
            <Text style={styles.summarySubtext}>
              {activeLeases.length} Active Lease{activeLeases.length === 1 ? "" : "s"} · {totalExposure.toLocaleString()} Contracted/Month
            </Text>
          </View>
        </View>

        <View style={styles.listActionBar}>
          <Text style={styles.sectionHeading}>Property Leases & Ledger</Text>
          <TouchableOpacity
            style={styles.secondaryGlassButtonLong}
            onPress={() => {
              setEditingLease(null);
              setLeaseTenantId("");
              setLeaseStart("");
              setLeaseEnd("");
              setLeaseRent("");
              setLeaseDeposit("");
              setLeaseTerms("");
              setShowLeaseModal(true);
            }}
          >
            <Text style={styles.secondaryGlassButtonLongText}>+ New Lease</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.previewButton}
          onPress={() => setPreviewTenantView(true)}
        >
          <Ionicons name="eye-outline" size={17} color="#1E293B" />
          <Text style={styles.auditActionText}>
            Preview Tenant View (what the renter sees)
          </Text>
          <Ionicons name="chevron-forward" size={17} color="#64748B" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.auditActionButton}
          onPress={() => router.push("/evidence-audit" as any)}
        >
          <Ionicons name="shield-checkmark-outline" size={17} color="#1E293B" />
          <Text style={styles.auditActionText}>
            Open Evidence Chain Auditor
          </Text>
          <Ionicons name="chevron-forward" size={17} color="#64748B" />
        </TouchableOpacity>
        <View style={styles.reportGrid}>
          {(
            [
              [
                "rental_portfolio",
                "Legal Notice Pack",
                "document-text-outline",
              ],
              ["tax", "URA Tax Estimate", "calculator-outline"],
              ["utility", "Utility Report", "water-outline"],
            ] as const
          ).map(([type, label, icon]) => (
            <TouchableOpacity
              key={type}
              style={styles.reportButton}
              onPress={() => handleGenerateReport(type)}
            >
              {generatingReport === type ? (
                <ActivityIndicator color="#2563EB" />
              ) : (
                <Ionicons name={icon} size={18} color="#2563EB" />
              )}
              <Text style={styles.reportButtonText}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.listActionBar}>
          <Text style={styles.sectionHeading}>Ledger Activity</Text>
        </View>
        {ledgerEntries.length > 0 ? (
          ledgerEntries.map((entry: any) => {
            const isCredit = Number(entry.credit) > 0;
            const amount = isCredit
              ? Number(entry.credit)
              : Number(entry.debit) || 0;
            return (
              <View key={entry.id} style={styles.glassPropertyCard}>
                <View style={styles.cardHeader}>
                  <Text style={styles.unitTitle}>
                    {(entry.transaction_type || "movement")
                      .replace(/_/g, " ")
                      .toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      styles.summaryValue,
                      { fontSize: 15, color: isCredit ? "#2563EB" : "#DC2626" },
                    ]}
                  >
                    {isCredit ? "+" : "−"} UGX {amount.toLocaleString()}
                  </Text>
                </View>
                <Text style={styles.tenantNameText}>
                  {entry.description ||
                    entry.transaction_reference ||
                    "Ledger movement"}
                </Text>
                <Text style={styles.metaText}>
                  Running Balance: UGX{" "}
                  {(Number(entry.running_balance) || 0).toLocaleString()} ·{" "}
                  {entry.created_at ? new Date(entry.created_at).toLocaleString() : "—"}
                </Text>
              </View>
            );
          })
        ) : (
          <View style={styles.glassPropertyCard}>
            <Text style={styles.metaText}>
              No ledger activity yet. Payments and releases settle into the
              escrow ledger here.
            </Text>
          </View>
        )}

        {leases.length > 0 ? (
          leases.map((lease) => (
            <View key={lease.id} style={styles.glassPropertyCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.unitTitle}>
                  {lease.asset_name || activeAsset?.name || "Rental Unit"}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    lease.status === "active"
                      ? styles.badgePaid
                      : styles.badgeArrears,
                  ]}
                >
                  <Text
                    style={
                      lease.status === "active"
                        ? styles.badgeTextPaid
                        : styles.badgeTextArrears
                    }
                  >
                    {lease.status?.toUpperCase() || "ACTIVE"}
                  </Text>
                </View>
              </View>

              <Text style={styles.tenantNameText}>
                Tenant: {lease.tenant_email || "Tenant"}
              </Text>
              <Text style={styles.metaText}>
                Monthly Commitment: UGX{" "}
                {(parseFloat(lease.monthly_rent) || 0).toLocaleString()}
              </Text>

              <View style={styles.healthBarContainer}>
                <View
                  style={[
                    styles.healthBarFill,
                    {
                      width: lease.status === "active" ? "100%" : "50%",
                      backgroundColor:
                        lease.status === "active" ? "#2563EB" : "#EF4444",
                    },
                  ]}
                />
              </View>

              <View style={styles.verticalButtonGroup}>
                <TouchableOpacity
                  style={styles.primaryActionButton}
                  onPress={() =>
                    handlePushPaymentPrompt(
                      lease.tenant_email || "tenant",
                      parseFloat(lease.monthly_rent || "0"),
                      lease.id,
                    )
                  }
                >
                  <Ionicons
                    name="phone-portrait-outline"
                    size={16}
                    color="#fff"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.primaryActionText}>
                    Push Mobile Money Prompt
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryGlassButtonLong}
                  onPress={() =>
                    openChat(
                      "lease",
                      lease.id,
                      `Message ${lease.tenant_name || lease.tenant_email || "Tenant"}`,
                    )
                  }
                >
                  <Text style={styles.secondaryGlassButtonLongText}>
                    💬 Message Tenant
                  </Text>
                </TouchableOpacity>

                {lease.status === "draft" ||
                lease.status === "pending_signature" ? (
                  <TouchableOpacity
                    style={styles.secondaryGlassButtonLong}
                    onPress={() => handleActivateLease(lease)}
                  >
                    <Text style={styles.secondaryGlassButtonLongText}>
                      Activate Lease (grants tenant access)
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.secondaryGlassButtonLong}
                    onPress={() => handleEditLease(lease)}
                  >
                    <Text style={styles.secondaryGlassButtonLongText}>
                      Edit Lease
                    </Text>
                  </TouchableOpacity>
                )}

                {lease.status === "active" && (
                  <TouchableOpacity
                    style={styles.dangerActionButton}
                    onPress={() => handleTerminateLease(lease)}
                  >
                    <Text style={styles.dangerActionText}>
                      Terminate Lease
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        ) : (
          <View style={styles.glassPropertyCard}>
            <Text style={styles.metaText}>
              No active leases exist yet for this asset.
            </Text>
            <Text style={styles.metaText}>
              Create a lease to start tracking rent, maintenance, and reports.
            </Text>
            <TouchableOpacity
              style={[styles.primaryActionButton, { marginTop: 12 }]}
              onPress={() => {
                setEditingLease(null);
                setLeaseTenantId("");
                setLeaseStart("");
                setLeaseEnd("");
                setLeaseRent("");
                setLeaseDeposit("");
                setLeaseTerms("");
                setShowLeaseModal(true);
              }}
            >
              <Text style={styles.primaryActionText}>Create New Lease</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.sectionHeading}>
          Maintenance Tickets ({maintenanceList.length})
        </Text>
        {maintenanceList.map((maint) => (
          <View key={maint.id} style={styles.maintCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.maintTitle}>{maint.title}</Text>
              <Text style={styles.maintStatus}>
                {maint.status?.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.maintDesc}>{maint.description}</Text>
            <TouchableOpacity
              style={styles.maintChatButton}
              onPress={() => openChat("maintenance", maint.id, maint.title)}
            >
              <Ionicons name="chatbubbles-outline" size={15} color="#2563EB" />
              <Text style={styles.maintChatText}>Open Chat</Text>
            </TouchableOpacity>
          </View>
        ))}

        <Text style={styles.sectionHeading}>Utility Reconciliation</Text>
        <View style={styles.utilityCard}>
          <View style={styles.utilityToggle}>
            {(["yaka", "nwsc"] as const).map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.utilityToggleButton,
                  utilityType === type && styles.utilityToggleButtonActive,
                ]}
                onPress={() => setUtilityType(type)}
              >
                <Text
                  style={
                    utilityType === type
                      ? styles.utilityToggleTextActive
                      : styles.utilityToggleText
                  }
                >
                  {type.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.utilityInputRow}>
            <TextInput
              value={utilityValue}
              onChangeText={setUtilityValue}
              keyboardType="numeric"
              placeholder="Meter reading"
              style={styles.utilityInput}
            />
            <TouchableOpacity
              style={styles.utilitySubmit}
              onPress={handleUtilityReading}
              disabled={submittingUtility}
            >
              {submittingUtility ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Ionicons name="add" size={22} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
          {hasSpike && (
            <View style={styles.spikeWarning}>
              <Ionicons name="warning-outline" size={16} color="#b26a00" />
              <Text style={styles.spikeWarningText}>
                {utilityType.toUpperCase()} usage is up {spikePercent}% from the
                previous reading.
              </Text>
            </View>
          )}
        </View>

        <Text style={styles.sectionHeading}>
          Generated Reports ({reports.length})
        </Text>
        {reports.slice(0, 3).map((report) => (
          <View key={report.id} style={styles.maintCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.maintTitle}>{report.title}</Text>
              <Text style={styles.maintStatus}>
                {report.status?.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.maintDesc}>
              {report.report_type} | {report.generated_at || report.created_at}
            </Text>
          </View>
        ))}

        {/* Lease Create / Edit Modal (owner) */}
        <Modal visible={showLeaseModal} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {editingLease ? "Edit Lease" : "Create Lease"}
              </Text>

              <Text style={styles.modalHint}>
                Tenant email — must be a registered account. Lease is created
                active and the tenant is granted access automatically.
              </Text>
              <TextInput
                placeholder="tenant@example.com"
                style={styles.modalInput}
                value={leaseTenantId}
                onChangeText={setLeaseTenantId}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TextInput
                placeholder="Start Date (YYYY-MM-DD)"
                style={styles.modalInput}
                value={leaseStart}
                onChangeText={setLeaseStart}
              />
              <TextInput
                placeholder="End Date (YYYY-MM-DD)"
                style={styles.modalInput}
                value={leaseEnd}
                onChangeText={setLeaseEnd}
              />
              <TextInput
                placeholder="Monthly Rent"
                style={styles.modalInput}
                value={leaseRent}
                onChangeText={setLeaseRent}
                keyboardType="numeric"
              />
              <TextInput
                placeholder="Deposit Amount"
                style={styles.modalInput}
                value={leaseDeposit}
                onChangeText={setLeaseDeposit}
                keyboardType="numeric"
              />
              <TextInput
                placeholder="Terms (optional)"
                style={styles.modalInput}
                value={leaseTerms}
                onChangeText={setLeaseTerms}
              />

              <View style={styles.modalActionsRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => {
                    setShowLeaseModal(false);
                    setEditingLease(null);
                  }}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalSubmitBtn}
                  onPress={handleCreateLease}
                  disabled={submittingLease}
                >
                  {submittingLease ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.modalSubmitText}>
                      {editingLease ? "Update Lease" : "Create Lease"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {renderChatModal()}
      </View>
    );
  }

  // TENANT VIEW
  if (isTenant || previewTenantView) {
    return (
      <View style={styles.container}>
        {previewTenantView && (
          <View style={styles.previewBanner}>
            <Ionicons name="eye-outline" size={16} color="#1E293B" />
            <Text style={styles.previewBannerText}>
              Previewing the tenant view. You are signed in as the landlord.
            </Text>
            <TouchableOpacity
              style={styles.previewBannerExit}
              onPress={() => setPreviewTenantView(false)}
            >
              <Text style={styles.previewBannerExitText}>Exit Preview</Text>
            </TouchableOpacity>
          </View>
        )}
        <Text style={styles.sectionHeading}>My Rental Lease Statement</Text>

        {leases.length > 0 ? (
          (() => {
            const currentLease =
              leases.find((lease) => lease.status === "active") || leases[0];
            const rentAmount = parseFloat(currentLease.monthly_rent || "0");
            return (
              <View style={styles.glassPropertyCard}>
                <View style={styles.cardHeader}>
                  <Text style={styles.tenantLabelHeading}>Current Lease</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      currentLease.status === "active"
                        ? styles.badgePaid
                        : styles.badgeArrears,
                    ]}
                  >
                    <Text
                      style={
                        currentLease.status === "active"
                          ? styles.badgeTextPaid
                          : styles.badgeTextArrears
                      }
                    >
                      {currentLease.status?.toUpperCase() || "PENDING"}
                    </Text>
                  </View>
                </View>

                <Text style={styles.invoiceAmount}>
                  UGX {rentAmount.toLocaleString()}
                </Text>
                <Text style={styles.dueDateText}>
                  Lease Period: {currentLease.start_date || "TBD"} -{" "}
                  {currentLease.end_date || "TBD"}
                </Text>

                {currentLease.landlord_name ? (
                  <View style={styles.landlordBox}>
                    <Text style={styles.landlordLabel}>LANDLORD</Text>
                    <Text style={styles.landlordName}>
                      {currentLease.landlord_name}
                    </Text>
                    {currentLease.landlord_phone ? (
                      <Text style={styles.metaText}>
                        {currentLease.landlord_phone}
                      </Text>
                    ) : null}
                    {currentLease.landlord_nin ? (
                      <Text style={styles.metaText}>
                        NIN: {currentLease.landlord_nin}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.healthBarContainer}>
                  <View
                    style={[
                      styles.healthBarFill,
                      { width: "80%", backgroundColor: "#2563EB" },
                    ]}
                  />
                </View>

                <View style={[styles.verticalButtonGroup, { marginTop: 16 }]}>
                  <TouchableOpacity
                    style={styles.primaryActionButton}
                    onPress={() =>
                      handlePushPaymentPrompt(
                        currentLease.tenant_email || "tenant",
                        rentAmount || 0,
                        currentLease.id,
                      )
                    }
                  >
                    <Ionicons
                      name="wallet-outline"
                      size={16}
                      color="#fff"
                      style={{ marginRight: 6 }}
                    />
                    <Text style={styles.primaryActionText}>
                      Pay Rent via Mobile Money (UGX{" "}
                      {rentAmount.toLocaleString()})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryGlassButtonLong}
                    onPress={() => setShowMaintModal(true)}
                  >
                    <Text style={styles.secondaryGlassButtonLongText}>
                      🛠️ Log Maintenance Request
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryGlassButtonLong}
                    onPress={() =>
                      openChat(
                        "lease",
                        currentLease.id,
                        `Message ${
                          currentLease.landlord_name || "Landlord"
                        }`,
                      )
                    }
                  >
                    <Text style={styles.secondaryGlassButtonLongText}>
                      💬 Message Landlord
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })()
        ) : (
          <View style={styles.glassPropertyCard}>
            <Text style={styles.metaText}>
              No lease details are available yet.
            </Text>
            <Text style={styles.metaText}>
              Contact your landlord or wait for a lease assignment.
            </Text>
          </View>
        )}

        <Text style={styles.sectionHeading}>
          My Maintenance Requests ({maintenanceList.length})
        </Text>
        {maintenanceList.map((maint) => (
          <View key={maint.id} style={styles.maintCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.maintTitle}>{maint.title}</Text>
              <Text style={styles.maintStatus}>
                {maint.status?.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.maintDesc}>{maint.description}</Text>
            <TouchableOpacity
              style={styles.maintChatButton}
              onPress={() => openChat("maintenance", maint.id, maint.title)}
            >
              <Ionicons name="chatbubbles-outline" size={15} color="#2563EB" />
              <Text style={styles.maintChatText}>Open Chat</Text>
            </TouchableOpacity>
          </View>
        ))}

        {/* Maintenance Request Modal */}
        <Modal visible={showMaintModal} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                Request Repair / Maintenance
              </Text>

              <TextInput
                placeholder="Title (e.g. Plumbing Leak)"
                style={styles.modalInput}
                value={maintTitle}
                onChangeText={setMaintTitle}
              />

              <TextInput
                placeholder="Describe the issue in detail..."
                style={[
                  styles.modalInput,
                  { height: 90, textAlignVertical: "top" },
                ]}
                multiline
                value={maintDesc}
                onChangeText={setMaintDesc}
              />

              <View style={styles.modalActionsRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setShowMaintModal(false)}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalSubmitBtn}
                  onPress={handleCreateMaintenance}
                  disabled={submittingMaint}
                >
                  {submittingMaint ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.modalSubmitText}>Submit</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Lease Create / Edit Modal */}
        <Modal visible={showLeaseModal} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {editingLease ? "Edit Lease" : "Create Lease"}
              </Text>

              <Text style={styles.modalHint}>
                {editingLease
                  ? "Tenant email (account email)"
                  : "Tenant email — must be a registered account. Lease is created active and the tenant is granted access automatically."}
              </Text>
              <TextInput
                placeholder="tenant@example.com"
                style={styles.modalInput}
                value={leaseTenantId}
                onChangeText={setLeaseTenantId}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TextInput
                placeholder="Start Date (YYYY-MM-DD)"
                style={styles.modalInput}
                value={leaseStart}
                onChangeText={setLeaseStart}
              />
              <TextInput
                placeholder="End Date (YYYY-MM-DD)"
                style={styles.modalInput}
                value={leaseEnd}
                onChangeText={setLeaseEnd}
              />
              <TextInput
                placeholder="Monthly Rent"
                style={styles.modalInput}
                value={leaseRent}
                onChangeText={setLeaseRent}
                keyboardType="numeric"
              />
              <TextInput
                placeholder="Deposit Amount"
                style={styles.modalInput}
                value={leaseDeposit}
                onChangeText={setLeaseDeposit}
                keyboardType="numeric"
              />
              <TextInput
                placeholder="Terms (optional)"
                style={styles.modalInput}
                value={leaseTerms}
                onChangeText={setLeaseTerms}
              />

              <View style={styles.modalActionsRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => {
                    setShowLeaseModal(false);
                    setEditingLease(null);
                  }}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalSubmitBtn}
                  onPress={handleCreateLease}
                  disabled={submittingLease}
                >
                  {submittingLease ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.modalSubmitText}>
                      {editingLease ? "Update Lease" : "Create Lease"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {renderChatModal()}
      </View>
    );
  }

  // RENTAL ROLE FALLBACK
  return (
    <View style={styles.container}>
      <Text style={styles.sectionHeading}>Rental Access</Text>
      <Text style={styles.metaText}>
        This rental workspace is only available for property owners and active
        tenants.
      </Text>
      <Text style={[styles.metaText, { marginTop: 12 }]}>
        Your role is not configured for rental operations.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, marginTop: 4 },
  loadingContainer: { padding: 32, alignItems: "center" },
  loadingText: { marginTop: 8, color: "#2563EB", fontWeight: "600" },
  sectionHeading: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 12,
    marginTop: 16,
  },

  portfolioSummaryGrid: { flexDirection: "row", gap: 12, marginBottom: 16 },
  summaryMiniCard: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(37, 99, 235, 0.08)",
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6b8c70",
    textTransform: "uppercase",
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E293B",
    marginVertical: 4,
  },
  summarySubtext: { fontSize: 11, color: "#64748B" },

  glassPropertyCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(37, 99, 235, 0.08)",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  unitTitle: { fontSize: 16, fontWeight: "700", color: "#1E293B" },
  tenantLabelHeading: { fontSize: 14, fontWeight: "600", color: "#64748B" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgePaid: { backgroundColor: "#F8FAFC" },
  badgeArrears: { backgroundColor: "#ffebee" },
  badgeTextPaid: { color: "#2563EB", fontSize: 11, fontWeight: "700" },
  badgeTextArrears: { color: "#c62828", fontSize: 11, fontWeight: "700" },

  tenantNameText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2563EB",
    marginBottom: 2,
  },
  metaText: { fontSize: 13, color: "#6b8c70", marginBottom: 12 },
  invoiceAmount: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 4,
  },
  dueDateText: {
    fontSize: 12,
    color: "#c62828",
    fontWeight: "600",
    marginBottom: 12,
  },

  healthBarContainer: {
    height: 6,
    backgroundColor: "#F8FAFC",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 12,
  },
  healthBarFill: { height: "100%", borderRadius: 3 },

  verticalButtonGroup: { gap: 8 },
  primaryActionButton: {
    backgroundColor: "#2563EB",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  primaryActionText: { color: "#fff", fontSize: 14, fontWeight: "700" },

  secondaryGlassButtonLong: {
    backgroundColor: "#f0f4f1",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(37, 99, 235, 0.1)",
  },
  secondaryGlassButtonLongText: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "700",
  },

  auditActionButton: {
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(37, 99, 235, 0.08)",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  auditActionText: {
    flex: 1,
    color: "#1E293B",
    fontSize: 14,
    fontWeight: "800",
  },

  reportGrid: { flexDirection: "row", gap: 8, marginBottom: 14 },
  reportButton: {
    flex: 1,
    minHeight: 72,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(37, 99, 235, 0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    gap: 6,
  },
  reportButtonText: {
    color: "#1E293B",
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
  },

  listActionBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  secondaryGlassButton: {
    backgroundColor: "#f0f4f1",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(37, 99, 235, 0.1)",
  },
  secondaryGlassButtonText: {
    color: "#2563EB",
    fontSize: 13,
    fontWeight: "700",
  },
  primaryActionButtonSmall: {
    backgroundColor: "#2563EB",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionTextSmall: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },

  utilityCard: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(37, 99, 235, 0.08)",
  },
  utilityToggle: { flexDirection: "row", gap: 8, marginBottom: 10 },
  utilityToggleButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: 8,
    backgroundColor: "#f0f4f1",
    alignItems: "center",
    justifyContent: "center",
  },
  utilityToggleButtonActive: { backgroundColor: "#2563EB" },
  utilityToggleText: { color: "#2563EB", fontWeight: "800", fontSize: 12 },
  utilityToggleTextActive: { color: "#fff", fontWeight: "800", fontSize: 12 },
  utilityInputRow: { flexDirection: "row", gap: 8 },
  utilityInput: {
    flex: 1,
    minHeight: 44,
    backgroundColor: "#f0f4f1",
    borderRadius: 8,
    paddingHorizontal: 12,
    color: "#1E293B",
    fontWeight: "700",
  },
  utilitySubmit: {
    width: 46,
    height: 44,
    borderRadius: 8,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  spikeWarning: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#fff8e1",
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  spikeWarningText: {
    flex: 1,
    color: "#8a5400",
    fontSize: 12,
    fontWeight: "700",
  },

  maintCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  maintTitle: { fontSize: 14, fontWeight: "700", color: "#1E293B" },
  maintStatus: { fontSize: 11, fontWeight: "700", color: "#2563EB" },
  maintDesc: { fontSize: 12, color: "#666", marginTop: 4 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { backgroundColor: "#fff", borderRadius: 20, padding: 20 },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: "#f0f4f1",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    fontSize: 14,
  },
  modalHint: {
    fontSize: 12,
    color: "#6b8c70",
    marginBottom: 8,
    lineHeight: 17,
  },
  previewButton: {
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(37, 99, 235, 0.08)",
    borderStyle: "dashed",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  previewBannerText: { flex: 1, color: "#1E293B", fontSize: 12 },
  previewBannerExit: {
    backgroundColor: "#2563EB",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  previewBannerExitText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  dangerActionButton: {
    backgroundColor: "#fff5f5",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(211, 47, 47, 0.3)",
  },
  dangerActionText: { color: "#c62828", fontSize: 14, fontWeight: "700" },
  modalActionsRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: "#f5f5f5",
  },
  modalCancelText: { color: "#666", fontWeight: "700" },
  modalSubmitBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: "#2563EB",
  },
  modalSubmitText: { color: "#fff", fontWeight: "700" },

  landlordBox: {
    backgroundColor: "#f0f4f1",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  landlordLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  landlordName: { fontSize: 14, fontWeight: "700", color: "#1E293B" },

  maintChatButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    alignSelf: "flex-start",
  },
  maintChatText: { color: "#2563EB", fontSize: 12, fontWeight: "800" },

  chatCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    maxHeight: "80%",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  chatSubtitle: { fontSize: 12, color: "#64748B", marginTop: 2 },
  chatScroll: { maxHeight: 360 },
  chatEmpty: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    marginTop: 24,
  },
  chatBubble: {
    maxWidth: "82%",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  chatBubbleMine: { backgroundColor: "#2563EB", alignSelf: "flex-end" },
  chatBubbleTheirs: { backgroundColor: "#f0f4f1", alignSelf: "flex-start" },
  chatSender: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
    marginBottom: 3,
  },
  chatTextMine: { color: "#fff", fontSize: 14, fontWeight: "600" },
  chatTextTheirs: { color: "#1E293B", fontSize: 14, fontWeight: "600" },
  chatInputRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  chatInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    backgroundColor: "#f0f4f1",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#1E293B",
    fontWeight: "600",
  },
  chatSend: {
    width: 48,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
});
