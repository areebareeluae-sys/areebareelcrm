import { sqliteTable, text, integer, real ,numeric} from 'drizzle-orm/sqlite-core';
// Users Table
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name : text('name').notNull(),
  email : text('email').notNull(),
  password : text('password').notNull(),
  phone : text('phone').notNull(),
  country : text('country').notNull(),
  image: text("image"), // Profile picture ka Cloudinary URL (by default null/empty)
  bio: text("bio"),     // Maximum 500 words/characters ki bio
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
  status: text('status').notNull().default('Active'), 

  // Role & Lead Distribution fields
  role: text('role').default('sales').notNull(), // 'admin' | 'manager' | 'sales' | 'viewer'
  permissions: text('permissions').default('[]').notNull(), // JSON array string e.g. '["view_leads","edit_leads"]'
  receiveLeads: integer('receive_leads').default(1).notNull(), // 1 = lead milegi, 0 = lead nahi milegi
  metaleadsdistributon: integer('metaleadsdistributon').default(0),
});
export const customer = sqliteTable('customer',{
  refname : text('refname').notNull(),
  refnumber : text('refnumber').notNull(),
  refemail : text('refemail').notNull(),
  refaddress : text('refaddress').notNull(),
  id: text('id').primaryKey(),
  fullname : text('fullname').notNull(),
  email : text('email').notNull(),
  phone : text('phone').notNull(),
  country : text('country').notNull(),
  city : text('city').notNull(),
  address : text('address').notNull(),
  tags: text('tags').notNull(),
  createdby : text('createdby').notNull(),
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
  status: text('status').notNull().default('Active'), 
});
export const leadcustomer = sqliteTable('leadcustomer', {
  id: text('id').primaryKey(),
  fullname: text('fullname').notNull(),
  phone: text('phone').notNull().unique(),
  email: text('email'),
  country: text('country'),
  city: text('city'),
  address: text('address'),
  tags: text('tags'),

  project: text('project'),
  priceMin: real('price_min'),
  priceMax: real('price_max'),

  refname: text('refname'),
  refnumber: text('refnumber'),
  refemail: text('refemail'),
  refaddress: text('refaddress'),
  nextFollowupDate: text('next_followup_date').notNull(), // Format: YYYY-MM-DD
  createdby: text('createdby').notNull(),
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
  status: text('status').notNull().default('new'), // Default status to 'new'

  // Lead Assignment & Reassignment Tracking
  assignedTo: text('assigned_to'), // Sales user ID
  assignedBy: text('assigned_by'), // Admin user ID/Name who assigned
  assignedAt: text('assigned_at'), // ISO timestamp of last assignment/reassignment
});
export const leads = sqliteTable('leads', {
  id: text('id').primaryKey(),
  customerId: text('customer_id').notNull().references(() => leadcustomer.id),
  remarks: text('remarks').notNull(),
  status: text('status').notNull().default('Pending'), // Pending, Completed, Cancelled
  createdBy: text('created_by').notNull(),
  createdByName: text('created_by_name'),
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
});
export const property = sqliteTable('property', {
  refname : text('refname').notNull(),
  refnumber : text('refnumber').notNull(),
  refemail : text('refemail').notNull(),
  refaddress : text('refaddress').notNull(),
  id: text('id').primaryKey(),
  title : text('title').notNull(),
  category : text('category').notNull(),
  description : text('description').notNull(),
  maxprice : numeric('price').notNull(),
  minprice : numeric('minprice').notNull(),
  address : text('address').notNull(),
  city : text('city').notNull(),
  country : text('country').notNull(),
  type : text('type').notNull(),
  bathrooms : integer('bathrooms').notNull(),
  bedrooms : integer('bedrooms').notNull(),
  area : numeric('area').notNull(),
  Garages : integer('garages').notNull(),
  images : text('images').notNull(),
  Purchaseorderid : text('Purchaseorderid').default(''),
  tags: text('tags').notNull(),
  salescustomerid : text('salescustomerid').notNull(),
  buyercustomerid : text('buyercustomerid').notNull(),
  advance : numeric('advance').notNull(),
  fullpaymentdate : text('fullpaymentdate').notNull(),
  createdby : text('createdby').notNull(),
  closedby : text('closedby').notNull(),
  closedprice : numeric('closedprice').notNull(),
  closeddate : text('closeddate').notNull(),
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
  status: text('status').notNull().default('Active'), 
});
export const crminvoice = sqliteTable('crminvoice', {
  id: text('id').primaryKey(),
  propertyid: text('propertyid').notNull(),
  agentid: text('agentid'),
  agentcommission: text('agentcommission'),
  companycommission: integer('companycommission').notNull(),
  govttax: text('govttax').notNull(),
  discount: text('discount').notNull(),
  totalammount: text('totalammount').notNull(),
  createdby: text('createdby').notNull(),
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
  status: text('status').notNull().default('Active'),
});
export const activityLogs = sqliteTable('activity_logs', {
  id: text('id').primaryKey(),
  userId: text('user_id'),
  userName: text('user_name'),
  operation: text('operation').notNull(), // 'CREATE' | 'UPDATE' | 'DELETE'
  method: text('method').notNull(), // 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  tableName: text('table_name').notNull(), // e.g. 'property', 'crminvoice', 'users'
  path: text('path').notNull(), // e.g. '/api/property/invoice'
  description: text('description').notNull(),
  createdAt: text('created_at').notNull(), // ISO timestamp (date + time)
  ipAddress: text('ip_address'),
});
export const securityGuards = sqliteTable('security_guards', {
  id: text('id').primaryKey(),
  buildingNo: integer('building_no').notNull(),
  buildingName: text('building_name').notNull(),
  securityGuard: text('security_guard').notNull(),
  contactNumber: text('contact_number').notNull(),
  description: text('description'), // 👈 Naya column add kiya gaya hai
  constructionStatus: text('construction_status').notNull(),
  tags: text('tags').default(''), // Tags column for editing & categorization
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
});
export const documents = sqliteTable('documents', {
  id: text('id').primaryKey(),
  tableName: text('table_name').notNull(), // Yeh batayega ke file kis ki hai: 'customer', 'property', ya 'security_guards'
  entityId: text('entity_id').notNull(),     // Uss specific record ki ID (Jaise customer.id ya property.id)
  fileUrl: text('file_url').notNull(),       // Cloudinary ka secure PDF/File URL
  title: text('title'),                      // Document ka title ya naam (Jaise: "Agreement", "Blueprint")
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
  status: text('status').notNull().default('Active'),
});
export const videos = sqliteTable('videos', {
  id: text('id').primaryKey(),
  tableName: text('table_name').notNull(), // Yeh batayega ke file kis ki hai: 'customer', 'property', ya 'security_guards'
  entityId: text('entity_id').notNull(),     // Uss specific record ki ID (Jaise customer.id ya property.id)
  fileUrl: text('file_url').notNull(),       // Cloudinary ka secure PDF/File URL
  title: text('title'),                      // Document ka title ya naam (Jaise: "Agreement", "Blueprint")
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
  status: text('status').notNull().default('Active'),
});
export const dealeruserscrm = sqliteTable('dealeruserscrm', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  cnicNumber: text('cnic_number').notNull().unique(),
  phoneNumber: text('phone_number').notNull().unique(),
  companyName: text('company_name').notNull(),
  companyAddress: text('company_address').notNull(),
  frontCnicImage: text('front_cnic_image').notNull(),
  backCnicImage: text('back_cnic_image').notNull(),
  password : text('password').notNull(),
  status: text('status', { enum: ['pending', 'approved', 'rejected'] })
    .notNull()
    .default('pending'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
});
export const metaCapiLogs = sqliteTable('meta_capi_logs', {
  id: text('id').primaryKey(),
  eventId: text('event_id').notNull().unique(), // Duplicate rokne ke liye unique ID
  customerId: text('customer_id').notNull(),
  eventName: text('event_name').notNull(), // e.g., Lead, QualifiedLead, Schedule, Purchase
  payload: text('payload').notNull(), // JSON string jo Meta ko bhejna hai
  status: text('status').notNull().default('PENDING'), // PENDING, SENT, FAILED
  retryCount: integer('retry_count').notNull().default(0),
  errorMessage: text('error_message'),
  sentAt: text('sent_at'),
  createdAt: text('created_at').$defaultFn(() => new Date().toISOString()),
});
export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  customerId: text('customer_id')
    .notNull()
    .references(() => leadcustomer.id, { onDelete: 'cascade' }),
  type: text('type').notNull(), // 'NEW_LEAD' | 'OVERDUE_FOLLOWUP'
  title: text('title').notNull(),
  message: text('message').notNull(),
  dedupeKey: text('dedupe_key').notNull().unique(), // e.g. "NEW_LEAD:custId:userId:assignedAt" ya "OVERDUE:custId:userId:2026-12-12"
  isRead: integer('is_read').default(0).notNull(), // 0 = unread, 1 = read
  createdAt: text('created_at')
    .$defaultFn(() => new Date().toISOString())
    .notNull(),
});
export const systemSettings = sqliteTable('system_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at'),
});

