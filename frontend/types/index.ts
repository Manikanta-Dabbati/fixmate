export type Member = {
  id: number;
  name: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN" | string;
  subject?: string;
};

export type Job = {
  id: string;
  service: string;
  state:
    | "REQUESTED"
    | "OFFERED"
    | "ASSIGNED"
    | "SCHEDULED"
    | "ENROUTE"
    | "ARRIVED"
    | "QUOTED"
    | "WORKING"
    | "COMPLETED"
    | "CANCELLED"
    | "UNAVAILABLE"
    | string;
  issue: string;
  address: string;
  lat: number;
  lon: number;
  technician_name: string | null;
  quote: number | null;
  quote_note: string | null;
  rating: number | null;
  preferred: string | null;
  price: number | null;
  tube_price: number | null;
  tyre: string;
  has_photo: boolean;
  paid: boolean;
  departed_at?: string | null;
  arrived_at?: string | null;
  delay_alerted?: boolean;
  cancel_reason?: string | null;
  inspection_fee?: number | null;
  inspection_fee_waived?: boolean;
  payment_method?: string | null;
  payment_ref?: string | null;
  paid_at?: string | null;
  expires?: string | null;
  payment_status?: string | null;
  company_handover_status?: "PENDING_HANDOVER" | "VERIFIED" | string | null;
  amount_collected?: number | null;
  collected_amount?: number | null;
};

export type SkillItem = {
  id: number;
  service: string;
  wheels: number;
  tube: boolean;
  status: "REQUESTED" | "APPROVED" | "REJECTED" | string;
  technician_name?: string;
  technician_id?: number;
};

export type Board = {
  user: Member;
  jobs: Job[];
  members: Member[];
  services: string[];
  csrf: string;
  online: boolean;
  escalationsCount?: number;
  delaysCount?: number;
  unverifiedPaymentsCount?: number;
  companyUpiVerified?: boolean;
  inspectionFeeApproved?: boolean;
  inspectionFees?: Record<string, number>;
  skills?: SkillItem[];
  pendingSkills?: SkillItem[];
};

export type QuoteItemLine = {
  itemType: "DIAGNOSTIC" | "LABOR" | "PARTS";
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};

export type QuoteRecord = {
  id: number;
  version: number;
  status: "PENDING_APPROVAL" | "APPROVED" | "DECLINED" | string;
  totalAmount: number;
  notes: string | null;
  createdAt: string;
  items: QuoteItemLine[];
};

export type ChatMessage = {
  id: number;
  bookingId: string;
  sender: string;
  senderName: string;
  senderRole: string;
  message: string;
  attachmentId?: number | null;
  attachmentUrl?: string | null;
  createdAt: string;
};

export type DigitalReceiptData = {
  receiptNumber: string;
  bookingId: string;
  date?: string;
  customerName: string;
  technicianName?: string;
  service: string;
  address: string;
  items: {
    description: string;
    item_type?: string;
    itemType?: string;
    quantity: number;
    unit_price?: number;
    unitPrice?: number;
    total_price?: number;
    totalPrice?: number;
  }[];
  grossAmount: number;
  inspectionFeeCredit: number;
  totalAmount: number;
  amountPaid: number;
  customerPaid?: number;
  verifiedPaid?: number;
  pendingHandover?: number;
  balanceDue: number;
  paymentStatus:
    | "VERIFIED"
    | "PENDING_VERIFICATION"
    | "COLLECTED_BY_TECHNICIAN"
    | "REJECTED"
    | "UNPAID";
  companyHandoverStatus?: string;
  paymentMethod?: string;
  paymentRef?: string | null;
  companyName: string;
  companyAddress?: string;
};

export type ReconPayment = {
  id: number;
  booking: string;
  amount: number;
  method: string;
  payment_type: string;
  status: string;
  transaction_ref?: string | null;
  notes?: string | null;
  rejection_reason?: string | null;
  recorded_at: string;
  verified_at?: string | null;
  collected_by_name: string;
  verified_by_name?: string | null;
  service: string;
  customer_name: string;
};

export type ReconData = {
  summary: {
    totalCollected: number;
    cashCollected: number;
    upiCollected: number;
    pendingCashHandover: number;
    pendingUpiVerification: number;
    rejectedPaymentsCount: number;
  };
  payments: ReconPayment[];
};

export type TrackingData = {
  bookingId?: string;
  state: string;
  trackingActive: boolean;
  message?: string;
  technicianName?: string;
  distanceKm?: number;
  eta?: string;
  locationAvailable?: boolean;
  destination?: {
    lat: number;
    lon: number;
    address?: string;
  };
  technicianLocation?: {
    lat: number;
    lon: number;
    accuracy?: number;
    recordedAt?: string;
    fresh?: boolean;
  };
  lat?: number | null;
  lon?: number | null;
  customerLat?: number;
  customerLon?: number;
  recordedAt?: string | null;
  stale?: boolean;
  distanceMeters?: number;
  etaMinutes?: number;
  etaStatus?: string;
};
