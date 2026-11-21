import { Board } from "@/types";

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
      quote_note: "Capacitor replacement and comprehensive coil pressure testing. 90-day warranty.",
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
      id: "fm-wash-3321",
      service: "Washing machine repair",
      state: "COMPLETED",
      issue: "Front-load drainage pump blockage",
      address: "Plot 89, Gachibowli, Hyderabad",
      lat: 17.4401,
      lon: 78.3489,
      technician_name: "Ramesh Kumar",
      quote: 650,
      quote_note: "Pump filter clearance and drain hose reseal",
      rating: 5,
      preferred: null,
      price: null,
      tube_price: null,
      tyre: "Unknown",
      has_photo: false,
      paid: false,
      payment_method: "CASH" // Pending handover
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
  unverifiedPaymentsCount: 2,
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
