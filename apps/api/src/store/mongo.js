// MongoDB (Atlas) user store. Reads documents written by v0 of the app (same collection and fields)
// and adds `districtId` / `language`. `mongoose` is imported lazily so the news API runs without it.

export async function createMongoStore(uri) {
  const { default: mongoose } = await import('mongoose');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });

  const schema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    salt: { type: String }, // only present on v0 accounts; new hashes embed their own salt
    country: { type: String, default: 'India' },
    state: { type: String, default: 'Karnataka' },
    district: { type: String }, // v0 free-text district name
    districtId: { type: String },
    language: { type: String, default: 'en' },
    newsPreference: { type: String, default: 'general' },
    createdAt: { type: Date, default: Date.now },
  });
  const User = mongoose.models.User || mongoose.model('User', schema);
  const deviceSchema = new mongoose.Schema({
    token: { type: String, required: true, unique: true },
    districtId: { type: String, default: null },
    language: { type: String, default: 'en' },
    prefs: { type: mongoose.Schema.Types.Mixed, default: {} },
    updatedAt: { type: Date, default: Date.now },
  });
  const Device = mongoose.models.Device || mongoose.model('Device', deviceSchema);
  const reportSchema = new mongoose.Schema({
    type: { type: String, required: true },
    message: { type: String, required: true },
    contact: { type: String, default: null },
    storyId: { type: String, default: null },
    storyTitle: { type: String, default: null },
    storySource: { type: String, default: null },
    districtId: { type: String, default: null },
    language: { type: String, default: 'en' },
    appVersion: { type: String, default: null },
    platform: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
  });
  const Report = mongoose.models.Report || mongoose.model('Report', reportSchema);

  const toUser = (d) => d && ({
    id: String(d._id), name: d.name, email: d.email, passwordHash: d.passwordHash, salt: d.salt || null,
    districtId: d.districtId || null, legacyDistrict: d.district || null, language: d.language || 'en',
    createdAt: d.createdAt?.toISOString?.() || null,
  });

  return {
    kind: 'mongo',
    async findByEmail(email) { return toUser(await User.findOne({ email }).lean()); },
    async findById(id) { return mongoose.isValidObjectId(id) ? toUser(await User.findById(id).lean()) : null; },
    async create(data) {
      try { return toUser((await User.create(data)).toObject()); }
      catch (e) { if (e?.code === 11000) return null; throw e; }
    },
    async update(id, patch) { return toUser(await User.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean()); },
    async deleteById(id) { return mongoose.isValidObjectId(id) ? !!(await User.findByIdAndDelete(id)) : false; },
    async saveDevice(d) {
      await Device.findOneAndUpdate(
        { token: d.token },
        { $set: { districtId: d.districtId ?? null, language: d.language || 'en', prefs: d.prefs || {}, updatedAt: new Date() } },
        { upsert: true },
      );
    },
    async removeDevice(token) { await Device.deleteOne({ token }); },
    async listDevices() {
      const rows = await Device.find({}).lean();
      return rows.map((r) => ({ token: r.token, districtId: r.districtId ?? null, language: r.language || 'en', prefs: r.prefs || {} }));
    },
    async saveReport(data) {
      const doc = await Report.create(data);
      return { id: String(doc._id), createdAt: doc.createdAt?.toISOString?.() || new Date().toISOString() };
    },
    async close() { await mongoose.disconnect(); },
  };
}
