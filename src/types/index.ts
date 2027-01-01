/** JSON shapes returned by the API (ids and dates already serialised). */

export type Role = "admin" | "employee";

export type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: Role;
};

export type User = {
  _id: string;
  name: string;
  username: string;
  role: Role;
  active: boolean;
  createdAt: string;
};

export type Product = {
  _id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  minPrice: number;
  stock: number;
  lowStockAt: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StockMovement = {
  _id: string;
  productName: string;
  change: number;
  balanceAfter: number;
  reason: string;
  note: string;
  date: string;
  createdByName: string;
};

export type Vendor = {
  _id: string;
  name: string;
  phone: string;
  address: string;
  openingBalance: number;
  note: string;
  active: boolean;
  createdAt: string;
};

export type VendorGoodsFlow = {
  /** Cost value bought from this vendor — within the date range when one is set. */
  purchased: number;
  /** Cost value bought from this vendor over all time. */
  purchasedAllTime: number;
  /** Cost value of their goods sold — within the date range when one is set. */
  sold: number;
  /** Cost value still on the shelf today, whatever range is being viewed. */
  remaining: number;
  /** What the sold goods fetched at the till, over the same range. */
  revenue: number;
  profit: number;
};

export type VendorWithBalance = Vendor & {
  purchased: number;
  paidAtPurchase: number;
  payments: number;
  balance: number;
  goods: VendorGoodsFlow;
};

export type Customer = {
  _id: string;
  name: string;
  phone: string;
  address: string;
  openingBalance: number;
  note: string;
  active: boolean;
  createdAt: string;
};

export type CustomerTotals = {
  bills: number;
  totalBilled: number;
  creditBilled: number;
  paidUpfront: number;
  received: number;
  balance: number;
  lastPurchase: string | null;
};

export type CustomerWithTotals = Customer & CustomerTotals;

export type CustomerPayment = {
  _id: string;
  customer: string;
  customerName: string;
  date: string;
  amount: number;
  method: "cash" | "card" | "bank" | "other";
  reference: string;
  note: string;
  createdByName: string;
};

/** A customer's bill, trimmed to what the statement shows. */
export type CustomerBill = {
  _id: string;
  billNo: string;
  date: string;
  total: number;
  paymentMethod: "cash" | "card" | "bank" | "credit";
  /** Handed over at the counter when the bill was written. */
  paidAmount: number;
  itemCount: number;
};

export type SaleItem = {
  product: string;
  name: string;
  sku: string;
  unit: string;
  qty: number;
  price: number;
  costPrice: number;
  amount: number;
};

export type Sale = {
  _id: string;
  billNo: string;
  customer?: string | null;
  date: string;
  items: SaleItem[];
  subTotal: number;
  discount: number;
  total: number;
  profit: number;
  /** How the money handed over came in; "credit" only on older bills. */
  paymentMethod: "cash" | "card" | "bank" | "credit";
  /** What the customer owed before this bill, frozen when it was written. */
  previousBalance?: number;
  /** Handed over at the counter — may settle older dues as well as this bill. */
  paidAmount?: number;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  note: string;
  createdByName: string;
};

export type PurchaseItem = {
  product: string;
  name: string;
  unit: string;
  qty: number;
  costPrice: number;
  amount: number;
};

export type Purchase = {
  _id: string;
  vendor: string;
  vendorName: string;
  invoiceNo: string;
  date: string;
  items: PurchaseItem[];
  total: number;
  paidAmount: number;
  paymentMethod: "cash" | "bank" | "other";
  note: string;
  createdByName: string;
};

export type VendorPayment = {
  _id: string;
  vendor: string;
  vendorName: string;
  date: string;
  amount: number;
  method: "cash" | "bank" | "cheque" | "other";
  reference: string;
  note: string;
  createdByName: string;
};

export type Expense = {
  _id: string;
  date: string;
  category: string;
  amount: number;
  note: string;
  createdByName: string;
};

export type LedgerEntry = {
  id: string;
  kind: "opening" | "purchase" | "payment";
  date: string;
  description: string;
  reference: string;
  debit: number;
  credit: number;
  balance: number;
};

export type PeriodTotals = {
  salesCount: number;
  /** Billed before any discount. */
  grossSales: number;
  discount: number;
  /** Billed after discount. */
  salesTotal: number;
  cashSales: number;
  cardBankSales: number;
  creditSales: number;
  oldDuesOnBills: number;
  costOfGoods: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
  purchases: number;
  purchasesPaid: number;
  purchasesPaidCash: number;
  vendorPayments: number;
  vendorCashPayments: number;
  customerReceipts: number;
  customerCashReceipts: number;
  expectedCash: number;
};

export type DayPoint = {
  day: string;
  sales: number;
  profit: number;
  expenses: number;
  netProfit: number;
  bills: number;
};

export type DashboardData = {
  today: PeriodTotals;
  month: PeriodTotals;
  range: PeriodTotals & { days: number };
  series: DayPoint[];
  topProducts: { id: string; name: string; qty: number; revenue: number; profit: number }[];
  paymentMix: { method: string; total: number; count: number }[];
  expensesByCategory: { category: string; total: number }[];
  vendors: { totalPayable: number; top: { id: string; name: string; balance: number }[] };
  inventory: {
    lowStock: { _id: string; name: string; stock: number; unit: string; lowStockAt: number }[];
    stockValueCost: number;
    stockValueRetail: number;
  };
  dayClosed: boolean;
};

export type DayClose = {
  _id: string;
  day: string;
  openingCash: number;
  countedCash: number;
  note: string;
  totals: {
    salesCount: number;
    salesTotal: number;
    cashSales: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
    vendorPayments: number;
    purchases: number;
    expectedCash: number;
    cashDifference: number;
  };
  closedByName: string;
  closedAt: string;
};

export type Statement = {
  from: string;
  to: string;
  totals: PeriodTotals;
  costOfGoods: number;
  series: DayPoint[];
  expensesByCategory: { category: string; total: number }[];
  topProducts: { id: string; name: string; qty: number; revenue: number; profit: number }[];
  paymentMix: { method: string; total: number; count: number }[];
  expenses: Expense[];
};
