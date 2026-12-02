// src/lib/permissions.ts
/**
 * Centralized permission + role registry — mirrors the backend exactly.
 *
 *   - PERMISSIONS : every permission string the backend seeds
 *                   (76 CRUD resources × 4 actions + 2 special)
 *   - ACCESS      : "can I see this page?" groups (any-of 4 actions)
 *   - ROLES       : every RBAC role name from seedRoles.ts
 *
 * Rules:
 *   - Never hardcode permission strings — always reference PERMISSIONS.*
 *   - Page-level → <Protected permissions={ACCESS.x}>
 *   - Buttons / cards → hasAccess({ permissions: PERMISSIONS.x.y })
 *   - Wildcards ("sales.*" and "*") still work in rbac.ts
 *   - Sales-order workflow roles ("A.M", "R.M", "N.S.M",
 *     "FULFILLMENT", "DELIVERY") are NOT RBAC roles — do not
 *     put them in ROLES.
 */

/* ============================================================
   Individual permissions
   Every entry below corresponds to a seeded permission in
   src/scripts/seedPermissions.ts. Do not rename keys without
   updating the backend. The string values MUST match exactly.
============================================================ */

export const PERMISSIONS = {
  /* ---------- SYSTEM ---------- */
  dashboard: {
    view: "dashboard.view",
    create: "dashboard.create",
    edit: "dashboard.edit",
    delete: "dashboard.delete",
  },

  /* ---------- INVENTORY ---------- */
  supplier: {
    view: "supplier.view",
    create: "supplier.create",
    edit: "supplier.edit",
    delete: "supplier.delete",
    approve: "supplier.approve",
    reject: "supplier.reject",
  },
  workorder: {
    view: "workorder.view",
    create: "workorder.create",
    edit: "workorder.edit",
    delete: "workorder.delete",
  },
  goodreceipt: {
    view: "goodreceipt.view",
    create: "goodreceipt.create",
    edit: "goodreceipt.edit",
    delete: "goodreceipt.delete",
  },
  rawmaterials: {
    view: "rawmaterials.view",
    create: "rawmaterials.create",
    edit: "rawmaterials.edit",
    delete: "rawmaterials.delete",
  },
  packingmaterials: {
    view: "packingmaterials.view",
    create: "packingmaterials.create",
    edit: "packingmaterials.edit",
    delete: "packingmaterials.delete",
  },
  finishedproducts: {
    view: "finishedproducts.view",
    create: "finishedproducts.create",
    edit: "finishedproducts.edit",
    delete: "finishedproducts.delete",
  },
  otherproducts: {
    view: "otherproducts.view",
    create: "otherproducts.create",
    edit: "otherproducts.edit",
    delete: "otherproducts.delete",
  },
  inventoryreport: {
    view: "inventoryreport.view",
    create: "inventoryreport.create",
    edit: "inventoryreport.edit",
    delete: "inventoryreport.delete",
  },
  factorytransfer: {
    view: "factorytransfer.view",
    create: "factorytransfer.create",
    edit: "factorytransfer.edit",
    delete: "factorytransfer.delete",
  },
  bom: {
    view: "bom.view",
    create: "bom.create",
    edit: "bom.edit",
    delete: "bom.delete",
  },
  production: {
    view: "production.view",
    create: "production.create",
    edit: "production.edit",
    delete: "production.delete",
  },
  wip: {
    view: "wip.view",
    create: "wip.create",
    edit: "wip.edit",
    delete: "wip.delete",
  },
  materialwip: {
    view: "materialwip.view",
    create: "materialwip.create",
    edit: "materialwip.edit",
    delete: "materialwip.delete",
  },

  /* ---------- SALES ---------- */
  salesdashboard: {
    view: "salesdashboard.view",
    create: "salesdashboard.create",
    edit: "salesdashboard.edit",
    delete: "salesdashboard.delete",
  },
  sales: {
    view: "sales.view",
    create: "sales.create",
    edit: "sales.edit",
    delete: "sales.delete",
  },
  delivery: {
    view: "delivery.view",
    create: "delivery.create",
    edit: "delivery.edit",
    delete: "delivery.delete",
  },
  tada: {
    view: "tada.view",
    create: "tada.create",
    edit: "tada.edit",
    delete: "tada.delete",
  },
  warehousetransfer: {
    view: "warehousetransfer.view",
    create: "warehousetransfer.create",
    edit: "warehousetransfer.edit",
    delete: "warehousetransfer.delete",
  },
  salesledger: {
    view: "salesledger.view",
    create: "salesledger.create",
    edit: "salesledger.edit",
    delete: "salesledger.delete",
  },
  dealerledger: {
    view: "dealerledger.view",
    create: "dealerledger.create",
    edit: "dealerledger.edit",
    delete: "dealerledger.delete",
  },
  dealer: {
    view: "dealer.view",
    create: "dealer.create",
    edit: "dealer.edit",
    delete: "dealer.delete",
  },
  zone: {
    view: "zone.view",
    create: "zone.create",
    edit: "zone.edit",
    delete: "zone.delete",
  },
  region: {
    view: "region.view",
    create: "region.create",
    edit: "region.edit",
    delete: "region.delete",
  },
  area: {
    view: "area.view",
    create: "area.create",
    edit: "area.edit",
    delete: "area.delete",
  },
  territory: {
    view: "territory.view",
    create: "territory.create",
    edit: "territory.edit",
    delete: "territory.delete",
  },
  warehouse: {
    view: "warehouse.view",
    create: "warehouse.create",
    edit: "warehouse.edit",
    delete: "warehouse.delete",
  },
  products: {
    view: "products.view",
    create: "products.create",
    edit: "products.edit",
    delete: "products.delete",
  },
  productpromotion: {
    view: "productpromotion.view",
    create: "productpromotion.create",
    edit: "productpromotion.edit",
    delete: "productpromotion.delete",
  },
  specialoffers: {
    view: "specialoffers.view",
    create: "specialoffers.create",
    edit: "specialoffers.edit",
    delete: "specialoffers.delete",
  },
  damages: {
    view: "damages.view",
    create: "damages.create",
    edit: "damages.edit",
    delete: "damages.delete",
  },
  return: {
    view: "return.view",
    create: "return.create",
    edit: "return.edit",
    delete: "return.delete",
  },
  incentive: {
    view: "incentive.view",
    create: "incentive.create",
    edit: "incentive.edit",
    delete: "incentive.delete",
  },
  salesreports: {
    view: "salesreports.view",
    create: "salesreports.create",
    edit: "salesreports.edit",
    delete: "salesreports.delete",
  },
  salesAndCollections: {
    view: "sales&collections.view",
    create: "sales&collections.create",
    edit: "sales&collections.edit",
    delete: "sales&collections.delete",
  },

  /* ---------- MARKETING & SALES ADMIN ---------- */
  marketingsalesadmin: {
    view: "marketingsalesadmin.view",
    create: "marketingsalesadmin.create",
    edit: "marketingsalesadmin.edit",
    delete: "marketingsalesadmin.delete",
  },
  prescription: {
    view: "prescription.view",
    create: "prescription.create",
    edit: "prescription.edit",
    delete: "prescription.delete",
  },
  campaigns: {
    view: "campaigns.view",
    create: "campaigns.create",
    edit: "campaigns.edit",
    delete: "campaigns.delete",
  },
  marketingsetup: {
    view: "marketingsetup.view",
    create: "marketingsetup.create",
    edit: "marketingsetup.edit",
    delete: "marketingsetup.delete",
  },
  crops: {
    view: "crops.view",
    create: "crops.create",
    edit: "crops.edit",
    delete: "crops.delete",
  },
  pesttypes: {
    view: "pesttypes.view",
    create: "pesttypes.create",
    edit: "pesttypes.edit",
    delete: "pesttypes.delete",
  },
  solutions: {
    view: "solutions.view",
    create: "solutions.create",
    edit: "solutions.edit",
    delete: "solutions.delete",
  },
  dose: {
    view: "dose.view",
    create: "dose.create",
    edit: "dose.edit",
    delete: "dose.delete",
  },

  /* ---------- ACCOUNTS ---------- */
  chartofaccounts: {
    view: "chartofaccounts.view",
    create: "chartofaccounts.create",
    edit: "chartofaccounts.edit",
    delete: "chartofaccounts.delete",
  },
  collections: {
    view: "collections.view",
    create: "collections.create",
    edit: "collections.edit",
    delete: "collections.delete",
  },
  vouchers: {
    view: "vouchers.view",
    create: "vouchers.create",
    edit: "vouchers.edit",
    delete: "vouchers.delete",
  },
  voucheradmin: {
    view: "voucheradmin.view",
    create: "voucheradmin.create",
    edit: "voucheradmin.edit",
    delete: "voucheradmin.delete",
  },
  receivevoucher: {
    view: "receivevoucher.view",
    create: "receivevoucher.create",
    edit: "receivevoucher.edit",
    delete: "receivevoucher.delete",
  },
  bankreceive: {
    view: "bankreceive.view",
    create: "bankreceive.create",
    edit: "bankreceive.edit",
    delete: "bankreceive.delete",
  },
  cashreceive: {
    view: "cashreceive.view",
    create: "cashreceive.create",
    edit: "cashreceive.edit",
    delete: "cashreceive.delete",
  },
  paymentvoucher: {
    view: "paymentvoucher.view",
    create: "paymentvoucher.create",
    edit: "paymentvoucher.edit",
    delete: "paymentvoucher.delete",
  },
  bankpayment: {
    view: "bankpayment.view",
    create: "bankpayment.create",
    edit: "bankpayment.edit",
    delete: "bankpayment.delete",
  },
  cashpayment: {
    view: "cashpayment.view",
    create: "cashpayment.create",
    edit: "cashpayment.edit",
    delete: "cashpayment.delete",
  },
  journalvoucher: {
    view: "journalvoucher.view",
    create: "journalvoucher.create",
    edit: "journalvoucher.edit",
    delete: "journalvoucher.delete",
  },
  contravoucher: {
    view: "contravoucher.view",
    create: "contravoucher.create",
    edit: "contravoucher.edit",
    delete: "contravoucher.delete",
  },
  accountsreports: {
    view: "accountsreports.view",
    create: "accountsreports.create",
    edit: "accountsreports.edit",
    delete: "accountsreports.delete",
  },
  financialreports: {
    view: "financialreports.view",
    create: "financialreports.create",
    edit: "financialreports.edit",
    delete: "financialreports.delete",
  },
  financialnotes: {
    view: "financialnotes.view",
    create: "financialnotes.create",
    edit: "financialnotes.edit",
    delete: "financialnotes.delete",
  },
  financialposition: {
    view: "financialposition.view",
    create: "financialposition.create",
    edit: "financialposition.edit",
    delete: "financialposition.delete",
  },
  profitloss: {
    view: "profitloss.view",
    create: "profitloss.create",
    edit: "profitloss.edit",
    delete: "profitloss.delete",
  },
  changesequity: {
    view: "changesequity.view",
    create: "changesequity.create",
    edit: "changesequity.edit",
    delete: "changesequity.delete",
  },
  ledger: {
    view: "ledger.view",
    create: "ledger.create",
    edit: "ledger.edit",
    delete: "ledger.delete",
  },
  trialbalance: {
    view: "trialbalance.view",
    create: "trialbalance.create",
    edit: "trialbalance.edit",
    delete: "trialbalance.delete",
  },
  otherreports: {
    view: "otherreports.view",
    create: "otherreports.create",
    edit: "otherreports.edit",
    delete: "otherreports.delete",
  },

  /* ---------- HR ---------- */
  hrpayroll: {
    view: "hrpayroll.view",
    create: "hrpayroll.create",
    edit: "hrpayroll.edit",
    delete: "hrpayroll.delete",
  },
  employees: {
    view: "employees.view",
    create: "employees.create",
    edit: "employees.edit",
    delete: "employees.delete",
  },
  payroll: {
    view: "payroll.view",
    create: "payroll.create",
    edit: "payroll.edit",
    delete: "payroll.delete",
  },
  attendance: {
    view: "attendance.view",
    create: "attendance.create",
    edit: "attendance.edit",
    delete: "attendance.delete",
  },

  /* ---------- ADMINISTRATION ---------- */
  admin: {
    view: "admin.view",
    create: "admin.create",
    edit: "admin.edit",
    delete: "admin.delete",
  },
  users: {
    view: "users.view",
    create: "users.create",
    edit: "users.edit",
    delete: "users.delete",
  },
  userslocation: {
    view: "userslocation.view",
    create: "userslocation.create",
    edit: "userslocation.edit",
    delete: "userslocation.delete",
  },
  userswarehouse: {
    view: "userswarehouse.view",
    create: "userswarehouse.create",
    edit: "userswarehouse.edit",
    delete: "userswarehouse.delete",
  },
  roles: {
    view: "roles.view",
    create: "roles.create",
    edit: "roles.edit",
    delete: "roles.delete",
  },
  departments: {
    view: "departments.view",
    create: "departments.create",
    edit: "departments.edit",
    delete: "departments.delete",
  },
  permissions: {
    view: "permissions.view",
    create: "permissions.create",
    edit: "permissions.edit",
    delete: "permissions.delete",
  },

  /* ---------- MEDIA ---------- */
  media: {
    view: "media.view",
    create: "media.create",
    edit: "media.edit",
    delete: "media.delete",
  },
} as const;

/* ============================================================
   Pre-built access groups — "can I see this page/module?"

   Every group = all 4 actions of that resource.
   Use with <Protected permissions={ACCESS.sales}> (match defaults
   to "any", so having just "view" is enough) and as the sidebar
   item's `permissions` array.
============================================================ */

export const ACCESS = {
  /* ---------- SYSTEM ---------- */
  dashboard: [
    PERMISSIONS.dashboard.view,
    PERMISSIONS.dashboard.create,
    PERMISSIONS.dashboard.edit,
    PERMISSIONS.dashboard.delete,
  ],

  /* ---------- INVENTORY ---------- */
  supplier: [
    PERMISSIONS.supplier.view,
    PERMISSIONS.supplier.create,
    PERMISSIONS.supplier.edit,
    PERMISSIONS.supplier.delete,
    PERMISSIONS.supplier.approve,
    PERMISSIONS.supplier.reject,
  ],
  workorder: [
    PERMISSIONS.workorder.view,
    PERMISSIONS.workorder.create,
    PERMISSIONS.workorder.edit,
    PERMISSIONS.workorder.delete,
  ],
  goodreceipt: [
    PERMISSIONS.goodreceipt.view,
    PERMISSIONS.goodreceipt.create,
    PERMISSIONS.goodreceipt.edit,
    PERMISSIONS.goodreceipt.delete,
  ],
  rawmaterials: [
    PERMISSIONS.rawmaterials.view,
    PERMISSIONS.rawmaterials.create,
    PERMISSIONS.rawmaterials.edit,
    PERMISSIONS.rawmaterials.delete,
  ],
  packingmaterials: [
    PERMISSIONS.packingmaterials.view,
    PERMISSIONS.packingmaterials.create,
    PERMISSIONS.packingmaterials.edit,
    PERMISSIONS.packingmaterials.delete,
  ],
  finishedproducts: [
    PERMISSIONS.finishedproducts.view,
    PERMISSIONS.finishedproducts.create,
    PERMISSIONS.finishedproducts.edit,
    PERMISSIONS.finishedproducts.delete,
  ],
  otherproducts: [
    PERMISSIONS.otherproducts.view,
    PERMISSIONS.otherproducts.create,
    PERMISSIONS.otherproducts.edit,
    PERMISSIONS.otherproducts.delete,
  ],
  inventoryreport: [
    PERMISSIONS.inventoryreport.view,
    PERMISSIONS.inventoryreport.create,
    PERMISSIONS.inventoryreport.edit,
    PERMISSIONS.inventoryreport.delete,
  ],
  factorytransfer: [
    PERMISSIONS.factorytransfer.view,
    PERMISSIONS.factorytransfer.create,
    PERMISSIONS.factorytransfer.edit,
    PERMISSIONS.factorytransfer.delete,
  ],
  bom: [
    PERMISSIONS.bom.view,
    PERMISSIONS.bom.create,
    PERMISSIONS.bom.edit,
    PERMISSIONS.bom.delete,
  ],
  production: [
    PERMISSIONS.production.view,
    PERMISSIONS.production.create,
    PERMISSIONS.production.edit,
    PERMISSIONS.production.delete,
  ],
  wip: [
    PERMISSIONS.wip.view,
    PERMISSIONS.wip.create,
    PERMISSIONS.wip.edit,
    PERMISSIONS.wip.delete,
  ],
  materialwip: [
    PERMISSIONS.materialwip.view,
    PERMISSIONS.materialwip.create,
    PERMISSIONS.materialwip.edit,
    PERMISSIONS.materialwip.delete,
  ],

  /* ---------- SALES ---------- */
  salesdashboard: [
    PERMISSIONS.salesdashboard.view,
    PERMISSIONS.salesdashboard.create,
    PERMISSIONS.salesdashboard.edit,
    PERMISSIONS.salesdashboard.delete,
  ],
  sales: [
    PERMISSIONS.sales.view,
    PERMISSIONS.sales.create,
    PERMISSIONS.sales.edit,
    PERMISSIONS.sales.delete,
  ],
  delivery: [
    PERMISSIONS.delivery.view,
    PERMISSIONS.delivery.create,
    PERMISSIONS.delivery.edit,
    PERMISSIONS.delivery.delete,
  ],
  tada: [
    PERMISSIONS.tada.view,
    PERMISSIONS.tada.create,
    PERMISSIONS.tada.edit,
    PERMISSIONS.tada.delete,
  ],
  warehousetransfer: [
    PERMISSIONS.warehousetransfer.view,
    PERMISSIONS.warehousetransfer.create,
    PERMISSIONS.warehousetransfer.edit,
    PERMISSIONS.warehousetransfer.delete,
  ],
  salesledger: [
    PERMISSIONS.salesledger.view,
    PERMISSIONS.salesledger.create,
    PERMISSIONS.salesledger.edit,
    PERMISSIONS.salesledger.delete,
  ],
  dealerledger: [
    PERMISSIONS.dealerledger.view,
    PERMISSIONS.dealerledger.create,
    PERMISSIONS.dealerledger.edit,
    PERMISSIONS.dealerledger.delete,
  ],
  dealer: [
    PERMISSIONS.dealer.view,
    PERMISSIONS.dealer.create,
    PERMISSIONS.dealer.edit,
    PERMISSIONS.dealer.delete,
  ],
  zone: [
    PERMISSIONS.zone.view,
    PERMISSIONS.zone.create,
    PERMISSIONS.zone.edit,
    PERMISSIONS.zone.delete,
  ],
  region: [
    PERMISSIONS.region.view,
    PERMISSIONS.region.create,
    PERMISSIONS.region.edit,
    PERMISSIONS.region.delete,
  ],
  area: [
    PERMISSIONS.area.view,
    PERMISSIONS.area.create,
    PERMISSIONS.area.edit,
    PERMISSIONS.area.delete,
  ],
  territory: [
    PERMISSIONS.territory.view,
    PERMISSIONS.territory.create,
    PERMISSIONS.territory.edit,
    PERMISSIONS.territory.delete,
  ],
  warehouse: [
    PERMISSIONS.warehouse.view,
    PERMISSIONS.warehouse.create,
    PERMISSIONS.warehouse.edit,
    PERMISSIONS.warehouse.delete,
  ],
  products: [
    PERMISSIONS.products.view,
    PERMISSIONS.products.create,
    PERMISSIONS.products.edit,
    PERMISSIONS.products.delete,
  ],
  productpromotion: [
    PERMISSIONS.productpromotion.view,
    PERMISSIONS.productpromotion.create,
    PERMISSIONS.productpromotion.edit,
    PERMISSIONS.productpromotion.delete,
  ],
  specialoffers: [
    PERMISSIONS.specialoffers.view,
    PERMISSIONS.specialoffers.create,
    PERMISSIONS.specialoffers.edit,
    PERMISSIONS.specialoffers.delete,
  ],
  damages: [
    PERMISSIONS.damages.view,
    PERMISSIONS.damages.create,
    PERMISSIONS.damages.edit,
    PERMISSIONS.damages.delete,
  ],
  return: [
    PERMISSIONS.return.view,
    PERMISSIONS.return.create,
    PERMISSIONS.return.edit,
    PERMISSIONS.return.delete,
  ],
  incentive: [
    PERMISSIONS.incentive.view,
    PERMISSIONS.incentive.create,
    PERMISSIONS.incentive.edit,
    PERMISSIONS.incentive.delete,
  ],
  salesreports: [
    PERMISSIONS.salesreports.view,
    PERMISSIONS.salesreports.create,
    PERMISSIONS.salesreports.edit,
    PERMISSIONS.salesreports.delete,
  ],
  salesAndCollections: [
    PERMISSIONS.salesAndCollections.view,
    PERMISSIONS.salesAndCollections.create,
    PERMISSIONS.salesAndCollections.edit,
    PERMISSIONS.salesAndCollections.delete,
  ],

  /* ---------- MARKETING & SALES ADMIN ---------- */
  marketingsalesadmin: [
    PERMISSIONS.marketingsalesadmin.view,
    PERMISSIONS.marketingsalesadmin.create,
    PERMISSIONS.marketingsalesadmin.edit,
    PERMISSIONS.marketingsalesadmin.delete,
  ],
  prescription: [
    PERMISSIONS.prescription.view,
    PERMISSIONS.prescription.create,
    PERMISSIONS.prescription.edit,
    PERMISSIONS.prescription.delete,
  ],
  campaigns: [
    PERMISSIONS.campaigns.view,
    PERMISSIONS.campaigns.create,
    PERMISSIONS.campaigns.edit,
    PERMISSIONS.campaigns.delete,
  ],
  marketingsetup: [
    PERMISSIONS.marketingsetup.view,
    PERMISSIONS.marketingsetup.create,
    PERMISSIONS.marketingsetup.edit,
    PERMISSIONS.marketingsetup.delete,
  ],
  crops: [
    PERMISSIONS.crops.view,
    PERMISSIONS.crops.create,
    PERMISSIONS.crops.edit,
    PERMISSIONS.crops.delete,
  ],
  pesttypes: [
    PERMISSIONS.pesttypes.view,
    PERMISSIONS.pesttypes.create,
    PERMISSIONS.pesttypes.edit,
    PERMISSIONS.pesttypes.delete,
  ],
  solutions: [
    PERMISSIONS.solutions.view,
    PERMISSIONS.solutions.create,
    PERMISSIONS.solutions.edit,
    PERMISSIONS.solutions.delete,
  ],
  dose: [
    PERMISSIONS.dose.view,
    PERMISSIONS.dose.create,
    PERMISSIONS.dose.edit,
    PERMISSIONS.dose.delete,
  ],

  /* ---------- ACCOUNTS ---------- */
  chartofaccounts: [
    PERMISSIONS.chartofaccounts.view,
    PERMISSIONS.chartofaccounts.create,
    PERMISSIONS.chartofaccounts.edit,
    PERMISSIONS.chartofaccounts.delete,
  ],
  collections: [
    PERMISSIONS.collections.view,
    PERMISSIONS.collections.create,
    PERMISSIONS.collections.edit,
    PERMISSIONS.collections.delete,
  ],
  vouchers: [
    PERMISSIONS.vouchers.view,
    PERMISSIONS.vouchers.create,
    PERMISSIONS.vouchers.edit,
    PERMISSIONS.vouchers.delete,
  ],
  voucheradmin: [
    PERMISSIONS.voucheradmin.view,
    PERMISSIONS.voucheradmin.create,
    PERMISSIONS.voucheradmin.edit,
    PERMISSIONS.voucheradmin.delete,
  ],
  receivevoucher: [
    PERMISSIONS.receivevoucher.view,
    PERMISSIONS.receivevoucher.create,
    PERMISSIONS.receivevoucher.edit,
    PERMISSIONS.receivevoucher.delete,
  ],
  bankreceive: [
    PERMISSIONS.bankreceive.view,
    PERMISSIONS.bankreceive.create,
    PERMISSIONS.bankreceive.edit,
    PERMISSIONS.bankreceive.delete,
  ],
  cashreceive: [
    PERMISSIONS.cashreceive.view,
    PERMISSIONS.cashreceive.create,
    PERMISSIONS.cashreceive.edit,
    PERMISSIONS.cashreceive.delete,
  ],
  paymentvoucher: [
    PERMISSIONS.paymentvoucher.view,
    PERMISSIONS.paymentvoucher.create,
    PERMISSIONS.paymentvoucher.edit,
    PERMISSIONS.paymentvoucher.delete,
  ],
  bankpayment: [
    PERMISSIONS.bankpayment.view,
    PERMISSIONS.bankpayment.create,
    PERMISSIONS.bankpayment.edit,
    PERMISSIONS.bankpayment.delete,
  ],
  cashpayment: [
    PERMISSIONS.cashpayment.view,
    PERMISSIONS.cashpayment.create,
    PERMISSIONS.cashpayment.edit,
    PERMISSIONS.cashpayment.delete,
  ],
  journalvoucher: [
    PERMISSIONS.journalvoucher.view,
    PERMISSIONS.journalvoucher.create,
    PERMISSIONS.journalvoucher.edit,
    PERMISSIONS.journalvoucher.delete,
  ],
  contravoucher: [
    PERMISSIONS.contravoucher.view,
    PERMISSIONS.contravoucher.create,
    PERMISSIONS.contravoucher.edit,
    PERMISSIONS.contravoucher.delete,
  ],
  accountsreports: [
    PERMISSIONS.accountsreports.view,
    PERMISSIONS.accountsreports.create,
    PERMISSIONS.accountsreports.edit,
    PERMISSIONS.accountsreports.delete,
  ],
  financialreports: [
    PERMISSIONS.financialreports.view,
    PERMISSIONS.financialreports.create,
    PERMISSIONS.financialreports.edit,
    PERMISSIONS.financialreports.delete,
  ],
  financialnotes: [
    PERMISSIONS.financialnotes.view,
    PERMISSIONS.financialnotes.create,
    PERMISSIONS.financialnotes.edit,
    PERMISSIONS.financialnotes.delete,
  ],
  financialposition: [
    PERMISSIONS.financialposition.view,
    PERMISSIONS.financialposition.create,
    PERMISSIONS.financialposition.edit,
    PERMISSIONS.financialposition.delete,
  ],
  profitloss: [
    PERMISSIONS.profitloss.view,
    PERMISSIONS.profitloss.create,
    PERMISSIONS.profitloss.edit,
    PERMISSIONS.profitloss.delete,
  ],
  changesequity: [
    PERMISSIONS.changesequity.view,
    PERMISSIONS.changesequity.create,
    PERMISSIONS.changesequity.edit,
    PERMISSIONS.changesequity.delete,
  ],
  ledger: [
    PERMISSIONS.ledger.view,
    PERMISSIONS.ledger.create,
    PERMISSIONS.ledger.edit,
    PERMISSIONS.ledger.delete,
  ],
  trialbalance: [
    PERMISSIONS.trialbalance.view,
    PERMISSIONS.trialbalance.create,
    PERMISSIONS.trialbalance.edit,
    PERMISSIONS.trialbalance.delete,
  ],
  otherreports: [
    PERMISSIONS.otherreports.view,
    PERMISSIONS.otherreports.create,
    PERMISSIONS.otherreports.edit,
    PERMISSIONS.otherreports.delete,
  ],

  /* ---------- HR ---------- */
  hrpayroll: [
    PERMISSIONS.hrpayroll.view,
    PERMISSIONS.hrpayroll.create,
    PERMISSIONS.hrpayroll.edit,
    PERMISSIONS.hrpayroll.delete,
  ],
  employees: [
    PERMISSIONS.employees.view,
    PERMISSIONS.employees.create,
    PERMISSIONS.employees.edit,
    PERMISSIONS.employees.delete,
  ],
  payroll: [
    PERMISSIONS.payroll.view,
    PERMISSIONS.payroll.create,
    PERMISSIONS.payroll.edit,
    PERMISSIONS.payroll.delete,
  ],
  attendance: [
    PERMISSIONS.attendance.view,
    PERMISSIONS.attendance.create,
    PERMISSIONS.attendance.edit,
    PERMISSIONS.attendance.delete,
  ],

  /* ---------- ADMINISTRATION ---------- */
  admin: [
    PERMISSIONS.admin.view,
    PERMISSIONS.admin.create,
    PERMISSIONS.admin.edit,
    PERMISSIONS.admin.delete,
  ],
  users: [
    PERMISSIONS.users.view,
    PERMISSIONS.users.create,
    PERMISSIONS.users.edit,
    PERMISSIONS.users.delete,
  ],
  userslocation: [
    PERMISSIONS.userslocation.view,
    PERMISSIONS.userslocation.create,
    PERMISSIONS.userslocation.edit,
    PERMISSIONS.userslocation.delete,
  ],
  userswarehouse: [
    PERMISSIONS.userswarehouse.view,
    PERMISSIONS.userswarehouse.create,
    PERMISSIONS.userswarehouse.edit,
    PERMISSIONS.userswarehouse.delete,
  ],
  roles: [
    PERMISSIONS.roles.view,
    PERMISSIONS.roles.create,
    PERMISSIONS.roles.edit,
    PERMISSIONS.roles.delete,
  ],
  departments: [
    PERMISSIONS.departments.view,
    PERMISSIONS.departments.create,
    PERMISSIONS.departments.edit,
    PERMISSIONS.departments.delete,
  ],
  permissions: [
    PERMISSIONS.permissions.view,
    PERMISSIONS.permissions.create,
    PERMISSIONS.permissions.edit,
    PERMISSIONS.permissions.delete,
  ],

  /* ---------- MEDIA ---------- */
  media: [
    PERMISSIONS.media.view,
    PERMISSIONS.media.create,
    PERMISSIONS.media.edit,
    PERMISSIONS.media.delete,
  ],
} as const;

/* ============================================================
   Roles — mirrors src/scripts/seedRoles.ts EXACTLY (28 roles).

   ⚠️  Prefer PERMISSIONS over ROLES wherever possible.
       Role checks are brittle; permission checks are the source
       of truth. Use ROLES only when you genuinely need
       "only this role can do X" (rare).

   ⚠️  The sales-order workflow uses role labels "A.M", "R.M",
       "N.S.M", "FULFILLMENT", "DELIVERY". Those live inside each
       SalesOrder document (approvalLogs) — they are NOT RBAC
       roles and must NOT be added here.
============================================================ */

export const ROLES = {
  /* ---------- SYSTEM ---------- */
  SUPER_ADMIN: "Super Admin",

  /* ---------- MANAGEMENT ---------- */
  CHAIRMAN: "Chairman",
  MANAGING_DIRECTOR: "Managing Director",
  CEO: "CEO",
  HEAD_OF_BUSINESS: "Head of Business",

  /* ---------- SALES ---------- */
  NSM: "NSM",
  ZSM: "ZSM",
  RSM: "RSM",
  SR_ASM: "Sr. ASM",
  ASM: "ASM",

  /* ---------- MARKETING ---------- */
  SR_PRODUCT_EXECUTIVE: "Sr. Product Executive",
  SR_MO: "Sr. MO",
  SR_EXECUTIVE: "Sr. Executive",
  SR_MARKETING_OFFICER: "Sr. Marketing Officer",
  MARKETING_OFFICER: "Marketing Officer",
  JR_MARKETING_OFFICER: "Jr. Marketing Officer",

  /* ---------- SALES PROMOTION ---------- */
  SPO: "Sales Promotion Officer (SPO)",
  JR_SPO: "Jr. (SPO)",

  /* ---------- DISTRIBUTION ---------- */
  DISTRIBUTION_OFFICER: "Distribution Officer",
  DRIVER_COVERED_VAN: "Driver (Covered Van)",
  DRIVER: "Driver",

  /* ---------- SALES ADMINISTRATION ---------- */
  ASSISTANT_ADMIN_SALES: "Assistant Admin (Sales)",

  /* ---------- IT ---------- */
  DEVELOPER: "Developer",

  /* ---------- ACCOUNTS ---------- */
  CFO: "CFO",
  EXECUTIVE_ACCOUNTS: "Executive Accounts",
  ACCOUNTS: "Accounts",
  JR_ACCOUNTS: "Jr. Accounts",

  /* ---------- ADMINISTRATION ---------- */
  NIGHT_GUARD: "Night Guard",
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];