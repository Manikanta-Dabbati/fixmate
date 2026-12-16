import { Board, DigitalReceiptData, ReconData } from "@/types";

export const DEMO_BOOKING_7821 = {
  id: "fm-demo-7821",
  service: "Puncture assistance",
  customerName: "Arjun Reddy",
  technicianName: "Ramesh Kumar (Assigned Field Technician)",
  technicianShortName: "Ramesh Kumar",
  address: "Cyber Towers Junction, Hitec City, Hyderabad 500081",
  issue: "Flat rear tubeless tyre puncture near Cyber Towers flyover ramp, Hitec City",
  lat: 17.4504,
  lon: 78.3808,
  tyre: "Tubeless",
  diagnosticFee: 149,
  repairFee: 301,
  grossAmount: 450,
  diagnosticCredit: 149,
  netAmount: 301,
  amountPaid: 301,
  customerBalance: 0,
  pendingHandover: 301,
  paymentMethod: "CASH",
  paymentStatus: "COLLECTED_BY_TECHNICIAN" as const,
  companyHandoverStatus: "PENDING_HANDOVER" as const,
  paymentRef: "CASH-REC-7821",
  receiptNumber: "FMX-DEMO-2026-001",
  recordedAt: "2026-11-21T18:45:00Z"
};

export const syntheticDemoReceipt: DigitalReceiptData = {
  receiptNumber: DEMO_BOOKING_7821.receiptNumber,
  bookingId: DEMO_BOOKING_7821.id,
  date: DEMO_BOOKING_7821.recordedAt,
  customerName: DEMO_BOOKING_7821.customerName,
  technicianName: DEMO_BOOKING_7821.technicianName,
  service: DEMO_BOOKING_7821.service,
  address: DEMO_BOOKING_7821.address,
  items: [
    {
      description: "On-site Roadside Diagnostic Inspection",
      itemType: "DIAGNOSTIC",
      quantity: 1,
      unitPrice: DEMO_BOOKING_7821.diagnosticFee,
      totalPrice: DEMO_BOOKING_7821.diagnosticFee
    },
    {
      description: "Tubeless Radial Tyre Puncture Repair & Valve Seal",
      itemType: "LABOR_AND_PARTS",
      quantity: 1,
      unitPrice: DEMO_BOOKING_7821.repairFee,
      totalPrice: DEMO_BOOKING_7821.repairFee
    }
  ],
  grossAmount: DEMO_BOOKING_7821.grossAmount,
  inspectionFeeCredit: DEMO_BOOKING_7821.diagnosticCredit,
  totalAmount: DEMO_BOOKING_7821.netAmount,
  amountPaid: DEMO_BOOKING_7821.amountPaid,
  customerPaid: DEMO_BOOKING_7821.amountPaid,
  pendingHandover: DEMO_BOOKING_7821.pendingHandover,
  balanceDue: DEMO_BOOKING_7821.customerBalance,
  paymentStatus: DEMO_BOOKING_7821.paymentStatus,
  companyHandoverStatus: DEMO_BOOKING_7821.companyHandoverStatus,
  paymentMethod: DEMO_BOOKING_7821.paymentMethod,
  paymentRef: DEMO_BOOKING_7821.paymentRef,
  companyName: "Fixmate Demonstration Environment (Synthetic Preview)",
  companyAddress: "Fixmate Interactive Simulation Instance · Not a Legal Invoice · No Tax / GST Applicable"
};

export const syntheticReconData: ReconData = {
  summary: {
    totalCollected: 10651,
    cashCollected: 2101,
    upiCollected: 8550,
    pendingCashHandover: DEMO_BOOKING_7821.pendingHandover, // 301
    pendingUpiVerification: 950,
    rejectedPaymentsCount: 0
  },
  payments: [
    {
      id: 101,
      booking: DEMO_BOOKING_7821.id,
      amount: DEMO_BOOKING_7821.amountPaid, // 301
      method: DEMO_BOOKING_7821.paymentMethod,
      payment_type: "SETTLEMENT",
      status: DEMO_BOOKING_7821.paymentStatus,
      transaction_ref: DEMO_BOOKING_7821.paymentRef,
      notes: "Cash collected on site (₹301); customer balance is ₹0, technician handover pending",
      recorded_at: DEMO_BOOKING_7821.recordedAt,
      collected_by_name: DEMO_BOOKING_7821.technicianShortName,
      service: DEMO_BOOKING_7821.service,
      customer_name: DEMO_BOOKING_7821.customerName
    },
    {
      id: 102,
      booking: "fm-upi-9920",
      amount: 950,
      method: "UPI",
      payment_type: "SETTLEMENT",
      status: "PENDING_VERIFICATION",
      transaction_ref: "UPI-UTR-98234112",
      notes: "Customer self-reported UTR; awaiting bank statement verification",
      recorded_at: "2026-11-21T17:15:00Z",
      collected_by_name: "Kiran Goud",
      service: "Vehicle repair",
      customer_name: "Sneha Rao"
    },
    {
      id: 103,
      booking: "fm-set-5510",
      amount: 1800,
      method: "CASH",
      payment_type: "SETTLEMENT",
      status: "VERIFIED",
      transaction_ref: "CASH-DEP-4491",
      notes: "Physically deposited at Hyderabad operations center",
      recorded_at: "2026-11-21T14:00:00Z",
      verified_at: "2026-11-21T15:30:00Z",
      collected_by_name: "Suresh Varma",
      verified_by_name: "Deepa Nair (Operations)",
      service: "AC repair",
      customer_name: "Vikram Malhotra"
    }
  ]
};

export const sampleCustomerBoard: Board = {
  user: {
    id: 101,
    name: "Arjun Reddy",
    role: "CUSTOMER",
    subject: "customer-arjun-101"
  },
  services: [
    "Puncture assistance",
    "Vehicle repair",
    "AC repair",
    "TV repair",
    "Washing machine repair"
  ],
  csrf: "sample-csrf-token",
  online: false,
  companyUpiVerified: false,
  inspectionFeeApproved: true,
  inspectionFees: {
    inspection_fee_ac: 199,
    inspection_fee_tv: 199,
    inspection_fee_washing_machine: 199,
    inspection_fee_vehicle: 249,
    inspection_fee_default: 149
  },
  members: [],
  jobs: [
    {
      id: "fm-puncture-9821",
      service: "Puncture assistance",
      state: "ENROUTE",
      issue: "Flat rear tubeless tyre near Hitec City Cyber Towers signal",
      address: "Cyber Towers Junction, Hitec City, Hyderabad 500081",
      lat: 17.4504,
      lon: 78.3808,
      technician_name: "Ramesh Kumar",
      quote: null,
      quote_note: null,
      rating: null,
      preferred: null,
      price: 250,
      tube_price: 300,
      tyre: "Tubeless",
      has_photo: true,
      paid: false,
      departed_at: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
      arrived_at: null,
      delay_alerted: false,
      inspection_fee: 0,
      inspection_fee_waived: true
    },
    {
      id: "fm-ac-7712",
      service: "AC repair",
      state: "QUOTED",
      issue: "Split AC cooling loss and rattling sound from compressor unit",
      address: "Flat 402, Rainbow Vistas, Moosapet, Hyderabad",
      lat: 17.4645,
      lon: 78.4312,
      technician_name: "Suresh Varma",
      quote: 850,
      quote_note: "Capacitor replacement and comprehensive coil pressure testing.",
      rating: null,
      preferred: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
      price: null,
      tube_price: null,
      tyre: "Unknown",
      has_photo: false,
      paid: false,
      arrived_at: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
      inspection_fee: 150,
      inspection_fee_waived: false
    },
    {
      id: "fm-tv-5541",
      service: "TV repair",
      state: "COMPLETED",
      issue: "55-inch LED TV display flickering after power surge",
      address: "Road No 12, Banjara Hills, Hyderabad",
      lat: 17.4156,
      lon: 78.4357,
      technician_name: "Mohammad Imran",
      quote: 1200,
      quote_note: "Power supply board component repair and surge protector check",
      rating: 5,
      preferred: null,
      price: null,
      tube_price: null,
      tyre: "Unknown",
      has_photo: true,
      paid: true,
      payment_method: "CASH",
      paid_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString()
    }
  ]
};

export const sampleTechnicianBoard: Board = {
  user: {
    id: 202,
    name: "Ramesh Kumar",
    role: "TECHNICIAN",
    subject: "tech-ramesh-202"
  },
  services: [
    "Puncture assistance",
    "Vehicle repair",
    "AC repair",
    "TV repair",
    "Washing machine repair"
  ],
  csrf: "sample-csrf-token",
  online: true,
  skills: [
    { id: 1, service: "Puncture assistance", wheels: 2, tube: true, status: "APPROVED" },
    { id: 2, service: "Puncture assistance", wheels: 4, tube: true, status: "APPROVED" },
    { id: 3, service: "Vehicle repair", wheels: 2, tube: false, status: "APPROVED" },
    { id: 4, service: "AC repair", wheels: 0, tube: false, status: "REQUESTED" }
  ],
  members: [],
  jobs: [
    {
      id: "fm-offer-4412",
      service: "Puncture assistance",
      state: "OFFERED",
      issue: "Two-wheeler puncture near Jubilee Hills Checkpost",
      address: "Road No 36, Jubilee Hills, Hyderabad",
      lat: 17.4284,
      lon: 78.4093,
      technician_name: null,
      quote: null,
      quote_note: null,
      rating: null,
      preferred: null,
      price: 150,
      tube_price: 200,
      tyre: "Tubeless",
      has_photo: false,
      paid: false,
      expires: new Date(Date.now() + 1000 * 600).toISOString()
    },
    {
      id: "fm-puncture-9821",
      service: "Puncture assistance",
      state: "ENROUTE",
      issue: "Flat rear tubeless tyre near Hitec City Cyber Towers signal",
      address: "Cyber Towers Junction, Hitec City, Hyderabad 500081",
      lat: 17.4504,
      lon: 78.3808,
      technician_name: "Ramesh Kumar",
      quote: null,
      quote_note: null,
      rating: null,
      preferred: null,
      price: 250,
      tube_price: 300,
      tyre: "Tubeless",
      has_photo: true,
      paid: false,
      departed_at: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
      arrived_at: null,
      delay_alerted: false,
      inspection_fee: 0,
      inspection_fee_waived: true
    },
    {
      id: DEMO_BOOKING_7821.id,
      service: DEMO_BOOKING_7821.service,
      state: "COMPLETED",
      issue: DEMO_BOOKING_7821.issue,
      address: DEMO_BOOKING_7821.address,
      lat: DEMO_BOOKING_7821.lat,
      lon: DEMO_BOOKING_7821.lon,
      technician_name: DEMO_BOOKING_7821.technicianShortName,
      quote: DEMO_BOOKING_7821.netAmount,
      quote_note: "Tubeless radial tyre puncture repair with valve seal",
      rating: 5,
      preferred: null,
      price: DEMO_BOOKING_7821.grossAmount,
      tube_price: DEMO_BOOKING_7821.grossAmount,
      tyre: DEMO_BOOKING_7821.tyre,
      has_photo: true,
      paid: false, // Backend accounting semantics: unverified by admin until physical cash handover
      payment_method: DEMO_BOOKING_7821.paymentMethod, // CASH
      payment_status: DEMO_BOOKING_7821.paymentStatus, // COLLECTED_BY_TECHNICIAN
      company_handover_status: DEMO_BOOKING_7821.companyHandoverStatus, // PENDING_HANDOVER
      amount_collected: DEMO_BOOKING_7821.amountPaid // Actual confirmed cash collected: ₹301
    }
  ]
};

export const sampleAdminBoard: Board = {
  user: {
    id: 1,
    name: "Operations Central",
    role: "ADMIN",
    subject: "admin-operations-1"
  },
  services: [
    "Puncture assistance",
    "Vehicle repair",
    "AC repair",
    "TV repair",
    "Washing machine repair"
  ],
  csrf: "sample-csrf-token",
  online: true,
  escalationsCount: 1,
  delaysCount: 1,
  unverifiedPaymentsCount: 1,
  companyUpiVerified: false,
  inspectionFeeApproved: true,
  inspectionFees: {
    inspection_fee_ac: 199,
    inspection_fee_tv: 199,
    inspection_fee_washing_machine: 199,
    inspection_fee_vehicle: 249,
    inspection_fee_default: 149
  },
  pendingSkills: [
    {
      id: 10,
      service: "AC repair",
      wheels: 0,
      tube: false,
      status: "REQUESTED",
      technician_name: "Ramesh Kumar",
      technician_id: 202
    },
    {
      id: 11,
      service: "TV repair",
      wheels: 0,
      tube: false,
      status: "REQUESTED",
      technician_name: "Kiran Goud",
      technician_id: 203
    }
  ],
  members: [
    { id: 1, name: "Operations Central", role: "ADMIN", subject: "admin-1" },
    { id: 202, name: "Ramesh Kumar", role: "TECHNICIAN", subject: "tech-ramesh" },
    { id: 203, name: "Kiran Goud", role: "TECHNICIAN", subject: "tech-kiran" },
    { id: 101, name: "Arjun Reddy", role: "CUSTOMER", subject: "cust-arjun" },
    { id: 102, name: "Priya Sharma", role: "CUSTOMER", subject: "cust-priya" }
  ],
  jobs: [
    {
      id: "fm-puncture-9821",
      service: "Puncture assistance",
      state: "ENROUTE",
      issue: "Flat rear tubeless tyre near Hitec City Cyber Towers signal",
      address: "Cyber Towers Junction, Hitec City, Hyderabad 500081",
      lat: 17.4504,
      lon: 78.3808,
      technician_name: "Ramesh Kumar",
      quote: null,
      quote_note: null,
      rating: null,
      preferred: null,
      price: 250,
      tube_price: 300,
      tyre: "Tubeless",
      has_photo: true,
      paid: false,
      delay_alerted: false
    },
    {
      id: "fm-delay-1102",
      service: "Vehicle repair",
      state: "ASSIGNED",
      issue: "Engine overheating on Outer Ring Road exit 19",
      address: "ORR Exit 19, Nanakramguda, Hyderabad",
      lat: 17.4182,
      lon: 78.3512,
      technician_name: "Kiran Goud",
      quote: null,
      quote_note: null,
      rating: null,
      preferred: null,
      price: 450,
      tube_price: null,
      tyre: "Unknown",
      has_photo: false,
      paid: false,
      delay_alerted: true
    },
    {
      id: "fm-unalloc-3301",
      service: "AC repair",
      state: "UNAVAILABLE",
      issue: "Commercial duct AC leakage in office conference room",
      address: "Mindspace IT Park, Building 12, Madhapur, Hyderabad",
      lat: 17.4392,
      lon: 78.3821,
      technician_name: null,
      quote: null,
      quote_note: null,
      rating: null,
      preferred: null,
      price: null,
      tube_price: null,
      tyre: "Unknown",
      has_photo: false,
      paid: false,
      delay_alerted: false
    }
  ]
};
