-- =============================================
-- Clinic Rewards - Clinic Services & Rewards Seed Data
-- =============================================
-- HOW TO USE:
--   Option A (fresh setup): Replace the "Service Items" and "Rewards"
--     INSERT blocks at the BOTTOM of supabase/schema.sql with the
--     blocks below, then run schema.sql in the Supabase SQL Editor.
--
--   Option B (existing project, keep schema): Run this whole file
--     in the Supabase SQL Editor. It first clears the old demo
--     services/rewards, then inserts the clinic items.
--     (Safe to re-run — uses ON CONFLICT DO NOTHING.)
--
-- Bilingual columns (name_en/name_ar/description_en/description_ar)
-- are populated for every service and reward so the patient-facing
-- services list renders fully in either Arabic or English.
-- =============================================

-- ---------- OPTION B: clean old demo data first ----------
-- (Comment these two DELETE lines out if you want to KEEP existing items)
DELETE FROM public.menu_items WHERE category IN ('General','Dental','Pediatrics','Lab Tests','Dermatology','Pharmacy');
DELETE FROM public.rewards WHERE name IN (
  'Free Follow-up','Free Blood Pressure Check','Free Blood Test','5 JOD Off Your Visit',
  'Free Dental Cleaning','Free General Consultation','Free Vaccination','Priority Booking',
  '10 JOD Off Your Visit','VIP Health Package'
);

-- =============================================
-- SERVICE CATEGORIES (clinic)
-- =============================================
INSERT INTO public.menu_categories (name, display_name, name_en, name_ar, icon, color, sort_order, visible) VALUES
  ('General',     'General',     'General Practice', 'طب عام',    'UtensilsCrossed', 'from-amber-500/20 to-orange-500/20',  0, true),
  ('Dental',      'Dental',      'Dental',           'أسنان',     'Beef',            'from-amber-500/20 to-orange-500/20',  1, true),
  ('Pediatrics',  'Pediatrics',  'Pediatrics',       'أطفال',     'Coffee',          'from-amber-700/20 to-yellow-600/20', 2, true),
  ('Lab Tests',   'Lab Tests',   'Lab Tests',        'تحاليل',    'Salad',           'from-green-500/20 to-emerald-500/20', 3, true),
  ('Dermatology', 'Dermatology', 'Dermatology',      'جلدية',     'Flame',           'from-orange-500/20 to-red-500/20',    4, true)
ON CONFLICT (name) DO UPDATE SET
  name_en = EXCLUDED.name_en,
  name_ar = EXCLUDED.name_ar;

-- =============================================
-- SERVICE ITEMS (clinic services)
-- =============================================
INSERT INTO public.menu_items
  (name, description, name_en, name_ar, description_en, description_ar, price, category) VALUES
  -- General Practice
  ('General Consultation', 'Comprehensive general health consultation with a licensed physician',
   'General Consultation', 'استشارة عامة',
   'Comprehensive general health consultation with a licensed physician',
   'استشارة صحية عامة شاملة مع طبيب مُرخص',
   25.00, 'General'),
  ('Follow-up Visit', 'Follow-up consultation to review progress and adjust treatment',
   'Follow-up Visit', 'زيارة متابعة',
   'Follow-up consultation to review progress and adjust treatment',
   'استشارة متابعة لمراجعة التقدم وضبط العلاج',
   15.00, 'General'),
  ('Health Check-up', 'Routine health check-up including vital signs and basic screening',
   'Health Check-up', 'فحص صحي دوري',
   'Routine health check-up including vital signs and basic screening',
   'فحص صحي دوري يشمل العلامات الحيوية والفحص الأساسي',
   35.00, 'General'),
  ('Blood Pressure Check', 'Quick blood pressure measurement and review',
   'Blood Pressure Check', 'فحص ضغط الدم',
   'Quick blood pressure measurement and review',
   'قياس سريع لضغط الدم والمراجعة',
   8.00, 'General'),
  -- Dental
  ('Dental Check-up', 'Comprehensive dental examination and oral health assessment',
   'Dental Check-up', 'فحص أسنان',
   'Comprehensive dental examination and oral health assessment',
   'فحص أسنان شامل وتقييم صحة الفم',
   20.00, 'Dental'),
  ('Dental Cleaning', 'Professional teeth cleaning and polishing',
   'Dental Cleaning', 'تنظيف الأسنان',
   'Professional teeth cleaning and polishing',
   'تنظيف وتلميع الأسنان الاحترافي',
   30.00, 'Dental'),
  ('Tooth Filling', 'Dental filling for cavities using composite material',
   'Tooth Filling', 'حشو أسنان',
   'Dental filling for cavities using composite material',
   'حشو أسنان للتسوس باستخدام مادة مركبة',
   45.00, 'Dental'),
  -- Pediatrics
  ('Child Consultation', 'Pediatric consultation for children health concerns',
   'Child Consultation', 'استشارة أطفال',
   'Pediatric consultation for children health concerns',
   'استشارة أطفال للمخاوف الصحية لدى الأطفال',
   28.00, 'Pediatrics'),
  ('Vaccination', 'Childhood and adult vaccination services',
   'Vaccination', 'تطعيم',
   'Childhood and adult vaccination services',
   'خدمات التطعيم للأطفال والبالغين',
   18.00, 'Pediatrics'),
  ('Growth Monitoring', 'Child growth and development monitoring check-up',
   'Growth Monitoring', 'متابعة النمو',
   'Child growth and development monitoring check-up',
   'فحص متابعة نمو وتطور الطفل',
   22.00, 'Pediatrics'),
  -- Lab Tests
  ('Blood Test', 'Complete blood count and basic panel testing',
   'Blood Test', 'تحليل دم',
   'Complete blood count and basic panel testing',
   'صورة دم كاملة وفحص لوحة أساسية',
   15.00, 'Lab Tests'),
  ('Urine Analysis', 'Routine urine analysis and screening',
   'Urine Analysis', 'تحليل بول',
   'Routine urine analysis and screening',
   'تحليل بول روتيني وفحص مسحي',
   10.00, 'Lab Tests'),
  ('Lipid Panel', 'Cholesterol and lipid profile blood test',
   'Lipid Panel', 'لوحة الدهون',
   'Cholesterol and lipid profile blood test',
   'فحص الكوليسترول وملف الدهون في الدم',
   20.00, 'Lab Tests'),
  ('Diabetes Screening', 'Blood glucose and HbA1c diabetes screening',
   'Diabetes Screening', 'فحص السكري',
   'Blood glucose and HbA1c diabetes screening',
   'فحص جلوكوز الدم والهيموجلوبين التراكمي للسكري',
   18.00, 'Lab Tests'),
  -- Dermatology
  ('Skin Consultation', 'Dermatology consultation for skin conditions',
   'Skin Consultation', 'استشارة جلدية',
   'Dermatology consultation for skin conditions',
   'استشارة جلدية لحالات البشرة',
   30.00, 'Dermatology'),
  ('Acne Treatment', 'Acne diagnosis and treatment plan',
   'Acne Treatment', 'علاج حب الشباب',
   'Acne diagnosis and treatment plan',
   'تشخيص وعلاج حب الشباب',
   40.00, 'Dermatology')
ON CONFLICT DO NOTHING;

-- =============================================
-- REWARDS (clinic-appropriate)
-- =============================================
INSERT INTO public.rewards
  (name, description, name_en, name_ar, description_en, description_ar, points_cost) VALUES
  ('Free Follow-up',            'Enjoy a free follow-up consultation on us!',
   'Free Follow-up',            'متابعة مجانية',
   'Enjoy a free follow-up consultation on us!',
   'استمتع بزيارة متابعة مجانية منّا!',
   100),
  ('Free Blood Pressure Check', 'A complimentary blood pressure check',
   'Free Blood Pressure Check', 'فحص ضغط دم مجاني',
   'A complimentary blood pressure check',
   'فحص ضغط دم مجاني على حسابنا',
   150),
  ('Free Blood Test',           'Complimentary basic blood test',
   'Free Blood Test',           'تحليل دم مجاني',
   'Complimentary basic blood test',
   'تحليل دم أساسي مجاني',
   200),
  ('5 JOD Off Your Visit',      'Get 5 JOD discount on any visit',
   '5 JOD Off Your Visit',      'خصم 5 د.أ على زيارتك',
   'Get 5 JOD discount on any visit',
   'احصل على خصم 5 د.أ على أي زيارة',
   250),
  ('Free Dental Cleaning',      'Professional dental cleaning on the house',
   'Free Dental Cleaning',      'تنظيف أسنان مجاني',
   'Professional dental cleaning on the house',
   'تنظيف أسنان احترافي على حسابنا',
   350),
  ('Free General Consultation', 'Our signature general consultation for free',
   'Free General Consultation', 'استشارة عامة مجانية',
   'Our signature general consultation for free',
   'استشارتنا العامة المميزة مجاناً',
   500),
  ('Free Vaccination',          'Choose any vaccination from our clinic',
   'Free Vaccination',          'تطعيم مجاني',
   'Choose any vaccination from our clinic',
   'اختر أي تطعيم من عيادتنا',
   300),
  ('Priority Booking',          'Get priority appointment booking for a month',
   'Priority Booking',          'حجز أولوية',
   'Get priority appointment booking for a month',
   'احصل على حجز موعد بأولوية لمدة شهر',
   180),
  ('10 JOD Off Your Visit',     'Get 10 JOD discount on any visit',
   '10 JOD Off Your Visit',     'خصم 10 د.أ على زيارتك',
   'Get 10 JOD discount on any visit',
   'احصل على خصم 10 د.أ على أي زيارة',
   500),
  ('VIP Health Package',        'Priority booking + free health check-up',
   'VIP Health Package',        'باقة صحة VIP',
   'Priority booking + free health check-up',
   'حجز أولوية + فحص صحي مجاني',
   750),
  ('Family Health Plan',        'Complimentary family health plan for 6 months',
   'Family Health Plan',        'باقة صحة عائلية',
   'Complimentary family health plan for 6 months',
   'باقة صحة عائلية مجانية لمدة 6 أشهر',
   1500)
ON CONFLICT DO NOTHING;
