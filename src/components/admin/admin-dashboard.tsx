'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuthStore } from '@/store/auth-store'
import { useAppStore, type AdminView } from '@/store/app-store'
import { api, DEFAULT_GRAND_WHEEL_SEGMENTS, DEFAULT_LUCKY_SCRATCH_PRIZES, type GrandWheelSegment, type LuckyScratchPrize } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import { useT } from '@/lib/i18n'
import { formatCurrencyDefault } from '@/lib/currency'
import { LanguageSwitcher } from '@/components/ui/language-switcher'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  BarChart3, Settings, UtensilsCrossed, Gift, Users, Coins,
  TrendingUp, Gamepad2, LogOut, Plus, Trash2, Edit3, Save, X,
  ShoppingBag, Award, Target, UsersRound, Zap, ImagePlus, Upload, Eye, EyeOff,
  ArrowUp, ArrowDown, Tag, RotateCcw, CalendarClock, MapPin, Phone, CheckCircle2, XCircle,
  Coffee, Salad, Beef, Cake, Flame, Pizza, Soup, IceCream, Croissant,
  Wine, Fish, Drumstick, Cookie, Sandwich, GlassWater,
  Apple, Carrot, Egg, Wheat, Donut, CupSoda,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts'
import { Switch } from '@/components/ui/switch'

const CHART_COLORS = ['#8b5cf6', '#a855f7', '#c084fc', '#ec4899', '#f59e0b', '#6366f1']

// Curated set of lucide-react icons the admin can pick for a menu category.
// The string keys are stored in the `menu_categories.icon` column and resolved
// at render time by both this dashboard and the customer-facing MenuView.
const CATEGORY_ICON_OPTIONS: { name: string; Icon: any }[] = [
  { name: 'UtensilsCrossed', Icon: UtensilsCrossed },
  { name: 'Coffee', Icon: Coffee },
  { name: 'Beef', Icon: Beef },
  { name: 'Salad', Icon: Salad },
  { name: 'Cake', Icon: Cake },
  { name: 'Flame', Icon: Flame },
  { name: 'Pizza', Icon: Pizza },
  { name: 'Soup', Icon: Soup },
  { name: 'IceCream', Icon: IceCream },
  { name: 'Croissant', Icon: Croissant },
  { name: 'Wine', Icon: Wine },
  { name: 'Fish', Icon: Fish },
  { name: 'Drumstick', Icon: Drumstick },
  { name: 'Cookie', Icon: Cookie },
  { name: 'Sandwich', Icon: Sandwich },
  { name: 'GlassWater', Icon: GlassWater },
  { name: 'Apple', Icon: Apple },
  { name: 'Carrot', Icon: Carrot },
  { name: 'Egg', Icon: Egg },
  { name: 'Wheat', Icon: Wheat },
  { name: 'Donut', Icon: Donut },
  { name: 'CupSoda', Icon: CupSoda },
]
const CATEGORY_ICON_MAP: Record<string, any> = Object.fromEntries(
  CATEGORY_ICON_OPTIONS.map(o => [o.name, o.Icon])
)
function resolveCategoryIcon(name: string | undefined): any {
  if (name && CATEGORY_ICON_MAP[name]) return CATEGORY_ICON_MAP[name]
  return UtensilsCrossed
}

// Curated set of tailwind gradient color classes for categories.
const CATEGORY_COLOR_OPTIONS: { label: string; classes: string }[] = [
  { label: 'Amber',   classes: 'from-amber-500/20 to-orange-500/20' },
  { label: 'Coffee',  classes: 'from-amber-700/20 to-yellow-600/20' },
  { label: 'Green',   classes: 'from-green-500/20 to-emerald-500/20' },
  { label: 'Orange',  classes: 'from-orange-500/20 to-red-500/20' },
  { label: 'Pink',    classes: 'from-pink-500/20 to-rose-500/20' },
  { label: 'Purple',  classes: 'from-purple-500/20 to-indigo-500/20' },
  { label: 'Teal',    classes: 'from-teal-500/20 to-cyan-500/20' },
  { label: 'Yellow',  classes: 'from-yellow-500/20 to-amber-500/20' },
]
// Default category list used as a fallback in the Add-Menu-Item dropdown when
// the menu_categories table is empty (e.g. before the admin sets anything up).
const DEFAULT_CATEGORY_NAMES = ['Main', 'Burgers', 'Coffee', 'Salads', 'Sides', 'Desserts']
// Fallback gradient classes for a category that has no `color` set.
const DEFAULT_FALLBACK_COLOR_CLASSES = 'from-amber-500/20 to-orange-500/20'

// All configurable games. New games can be hidden/shown by the admin via the
// `game_enabled_<type>` setting (default = visible).
const GAME_INFO: Record<string, { label: string; icon: string; color: string }> = {
  burger_catch: { label: 'Health Catch', icon: '❤️', color: 'from-amber-500/20 to-orange-500/20' },
  coffee_shooter: { label: 'Vitamin Shooter', icon: '💊', color: 'from-amber-700/20 to-yellow-600/20' },
  grand_wheel: { label: 'Grand Wheel', icon: '🎰', color: 'from-purple-500/20 to-pink-500/20' },
  shoot_target: { label: 'Shoot on Target', icon: '🥅', color: 'from-rose-500/20 to-red-600/20' },
  lucky_scratch: { label: 'Lucky Scratch', icon: '🎟️', color: 'from-fuchsia-500/20 to-purple-600/20' },
}
const ALL_GAME_KEYS = Object.keys(GAME_INFO)

export function AdminDashboard() {
  const { t, locale } = useT()
  const { logout } = useAuthStore()
  const { adminView, setAdminView } = useAppStore()
  const [analytics, setAnalytics] = useState<any>(null)
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [menuItems, setMenuItems] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [rewards, setRewards] = useState<any[]>([])
  const [allMissions, setAllMissions] = useState<any[]>([])
  const [allCustomers, setAllCustomers] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  // Edit states
  const [editingMenuItem, setEditingMenuItem] = useState<string | null>(null)
  const [editingReward, setEditingReward] = useState<string | null>(null)
  // Bilingual Menu Item create state — `name` and `description` are kept in
  // sync with the English values to preserve backward compatibility with any
  // legacy code paths that still read those columns.
  const [newMenuItem, setNewMenuItem] = useState<{
    name: string
    nameEn: string
    nameAr: string
    description: string
    descriptionEn: string
    descriptionAr: string
    price: string
    category: string
    imageUrl: string
  }>({
    name: '',
    nameEn: '',
    nameAr: '',
    description: '',
    descriptionEn: '',
    descriptionAr: '',
    price: '',
    category: 'Main',
    imageUrl: '',
  })
  const [newMenuImageFile, setNewMenuImageFile] = useState<File | null>(null)
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null)
  const menuImageInputRef = useRef<HTMLInputElement>(null)
  const editMenuImageInputRef = useRef<HTMLInputElement>(null)
  // Category management state — bilingual display names
  const [newCategory, setNewCategory] = useState<{
    name: string
    nameEn: string
    nameAr: string
    displayName: string
    icon: string
    color: string
  }>({
    name: '',
    nameEn: '',
    nameAr: '',
    displayName: '',
    icon: 'UtensilsCrossed',
    color: CATEGORY_COLOR_OPTIONS[0].classes,
  })
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [editCategoryData, setEditCategoryData] = useState<{
    name: string
    nameEn: string
    nameAr: string
    displayName: string
    icon: string
    color: string
  }>({
    name: '',
    nameEn: '',
    nameAr: '',
    displayName: '',
    icon: 'UtensilsCrossed',
    color: CATEGORY_COLOR_OPTIONS[0].classes,
  })
  const [newReward, setNewReward] = useState<{
    name: string
    nameEn: string
    nameAr: string
    description: string
    descriptionEn: string
    descriptionAr: string
    pointsCost: string
  }>({
    name: '',
    nameEn: '',
    nameAr: '',
    description: '',
    descriptionEn: '',
    descriptionAr: '',
    pointsCost: '',
  })
  const [newMission, setNewMission] = useState({ type: 'custom', title: '', target: '', points: '', forAll: true, customerId: '' })
  const [editingMission, setEditingMission] = useState<string | null>(null)
  const [editMissionData, setEditMissionData] = useState({ title: '', target: '', points: '' })

  // ---------- Game prize configuration state ----------
  // Admin-editable layouts for the Grand Wheel segments and Lucky Scratch
  // prizes. Loaded from app_settings on mount; saved back as JSON.
  const [grandWheelSegments, setGrandWheelSegments] = useState<GrandWheelSegment[]>(DEFAULT_GRAND_WHEEL_SEGMENTS)
  const [luckyScratchPrizes, setLuckyScratchPrizes] = useState<LuckyScratchPrize[]>(DEFAULT_LUCKY_SCRATCH_PRIZES)
  const [gameConfigLoading, setGameConfigLoading] = useState(true)
  const [savingGameConfig, setSavingGameConfig] = useState<'grand_wheel' | 'lucky_scratch' | null>(null)

  // ---------- Appointment + Clinic management state ----------
  const [appointments, setAppointments] = useState<any[]>([])
  const [clinics, setClinics] = useState<any[]>([])
  const [apptFilter, setApptFilter] = useState<string>('all')
  // New clinic form
  const [newClinic, setNewClinic] = useState<{
    name: string
    nameEn: string
    nameAr: string
    address: string
    phone: string
    sun: string
    mon: string
    tue: string
    wed: string
    thu: string
    fri: string
    sat: string
    slotDuration: string
  }>({
    name: '', nameEn: '', nameAr: '', address: '', phone: '',
    sun: '09:00-17:00', mon: '09:00-17:00', tue: '09:00-17:00', wed: '09:00-17:00', thu: '09:00-17:00', fri: '', sat: '',
    slotDuration: '30',
  })
  const [editingClinicId, setEditingClinicId] = useState<string | null>(null)
  const [editClinicData, setEditClinicData] = useState<any>(null)

  const adminNavItems: { key: AdminView; label: string; icon: any }[] = [
    { key: 'analytics', label: t('analytics'), icon: BarChart3 },
    { key: 'settings', label: t('settings'), icon: Settings },
    { key: 'appointments', label: t('appointmentManagement'), icon: CalendarClock },
    { key: 'menu', label: t('menuManagement'), icon: UtensilsCrossed },
    { key: 'rewards', label: t('rewardManagement'), icon: Gift },
    { key: 'missions', label: t('missionManagement'), icon: Target },
  ]

  const fetchData = useCallback(async () => {
    try {
      const [analyticsData, settingsData, menuData, rewardsData, categoriesData] = await Promise.all([
        api.getAnalytics(),
        api.getSettings(),
        api.getAllMenuItems(),
        api.getRewards(),
        api.getMenuCategories(),
      ])
      setAnalytics(analyticsData)
      setSettings(settingsData.settings)
      setMenuItems(menuData.menuItems)
      setRewards(rewardsData.rewards)
      setCategories(categoriesData.categories || [])
    } catch (error) {
      console.error('Failed to fetch admin data:', error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const fetchMissions = useCallback(async () => {
    try {
      const [missionsData, customersData] = await Promise.all([
        api.getAllMissions(),
        supabase.from('customers').select('id, name, phone, role').eq('role', 'customer'),
      ])
      setAllMissions(missionsData.missions)
      setAllCustomers(customersData.data || [])
    } catch (error) {
      console.error('Failed to fetch missions:', error)
    }
  }, [])

  useEffect(() => {
    fetchData()
    fetchMissions()
  }, [fetchData, fetchMissions])

  // Fetch admin-configurable game prize layouts (Grand Wheel segments +
  // Lucky Scratch prizes) in parallel. Falls back to defaults if either
  // call fails or no config has been saved yet.
  useEffect(() => {
    let cancelled = false
    Promise.all([
      api.getGrandWheelConfig(),
      api.getLuckyScratchConfig(),
    ])
      .then(([segments, prizes]) => {
        if (cancelled) return
        if (segments?.length) setGrandWheelSegments(segments)
        if (prizes?.length) setLuckyScratchPrizes(prizes)
      })
      .catch(err => console.error('Failed to fetch game configs:', err))
      .finally(() => {
        if (!cancelled) setGameConfigLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  // ---------- Game config handlers ----------
  const handleSaveGrandWheelConfig = async () => {
    setSavingGameConfig('grand_wheel')
    try {
      await api.updateGrandWheelConfig(grandWheelSegments)
      toast.success(t('grandWheelConfigSaved'))
    } catch (error: any) {
      toast.error(error.message || t('failedToSaveGameConfig'))
    } finally {
      setSavingGameConfig(null)
    }
  }

  const handleSaveLuckyScratchConfig = async () => {
    setSavingGameConfig('lucky_scratch')
    try {
      await api.updateLuckyScratchConfig(luckyScratchPrizes)
      toast.success(t('luckyScratchConfigSaved'))
    } catch (error: any) {
      toast.error(error.message || t('failedToSaveGameConfig'))
    } finally {
      setSavingGameConfig(null)
    }
  }

  // ---------- Appointment + Clinic handlers ----------
  const fetchAppointmentsAndClinics = useCallback(async () => {
    try {
      const [apptsData, clinicsData] = await Promise.all([
        api.getAllAppointments(),
        api.getAllClinics(),
      ])
      setAppointments(apptsData.appointments || [])
      setClinics(clinicsData.clinics || [])
    } catch (err) {
      console.error('Failed to fetch appointments/clinics:', err)
    }
  }, [])

  useEffect(() => {
    fetchAppointmentsAndClinics()
  }, [fetchAppointmentsAndClinics])

  const buildWorkingHours = (data: { sun: string; mon: string; tue: string; wed: string; thu: string; fri: string; sat: string }) => {
    const wh: Record<string, string> = {}
    ;(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const).forEach(day => {
      const v = data[day].trim()
      if (v) wh[day] = v
    })
    return wh
  }

  const handleCreateClinic = async () => {
    if (!newClinic.name.trim()) {
      toast.error(t('failedToCreateClinic'))
      return
    }
    try {
      await api.createClinic({
        name: newClinic.name,
        nameEn: newClinic.nameEn,
        nameAr: newClinic.nameAr,
        address: newClinic.address,
        phone: newClinic.phone,
        workingHours: buildWorkingHours(newClinic),
        slotDurationMinutes: parseInt(newClinic.slotDuration) || 30,
        visible: true,
        sortOrder: clinics.length,
      })
      toast.success(t('clinicCreated'))
      setNewClinic({
        name: '', nameEn: '', nameAr: '', address: '', phone: '',
        sun: '09:00-17:00', mon: '09:00-17:00', tue: '09:00-17:00', wed: '09:00-17:00', thu: '09:00-17:00', fri: '', sat: '',
        slotDuration: '30',
      })
      fetchAppointmentsAndClinics()
    } catch (error: any) {
      toast.error(error.message || t('failedToCreateClinic'))
    }
  }

  const handleUpdateClinic = async (id: string) => {
    if (!editClinicData) return
    try {
      await api.updateClinic(id, {
        name: editClinicData.name,
        nameEn: editClinicData.nameEn,
        nameAr: editClinicData.nameAr,
        address: editClinicData.address,
        phone: editClinicData.phone,
        workingHours: buildWorkingHours(editClinicData),
        slotDurationMinutes: parseInt(editClinicData.slotDuration) || 30,
      })
      toast.success(t('clinicUpdated'))
      setEditingClinicId(null)
      setEditClinicData(null)
      fetchAppointmentsAndClinics()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdateClinic'))
    }
  }

  const handleDeleteClinic = async (id: string) => {
    try {
      await api.deleteClinic(id)
      toast.success(t('clinicDeleted'))
      fetchAppointmentsAndClinics()
    } catch (error: any) {
      toast.error(error.message || t('failedToDeleteClinic'))
    }
  }

  const handleConfirmAppointment = async (id: string) => {
    try {
      await api.updateAppointmentStatus(id, 'confirmed')
      toast.success(t('appointmentStatusUpdated'))
      fetchAppointmentsAndClinics()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdateAppointment'))
    }
  }

  const handleCancelAppointment = async (id: string) => {
    try {
      await api.updateAppointmentStatus(id, 'cancelled')
      toast.success(t('appointmentStatusUpdated'))
      fetchAppointmentsAndClinics()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdateAppointment'))
    }
  }

  const handleMarkNoShow = async (id: string) => {
    try {
      await api.updateAppointmentStatus(id, 'no_show')
      toast.success(t('appointmentStatusUpdated'))
      fetchAppointmentsAndClinics()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdateAppointment'))
    }
  }

  const handleCompleteAppointment = async (id: string) => {
    try {
      const result = await api.completeAppointment(id)
      toast.success(t('appointmentCompleted', { points: result.pointsAwarded }))
      fetchAppointmentsAndClinics()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdateAppointment'))
    }
  }

  // Need supabase for direct customer query

  const handleSaveSettings = async () => {
    setIsSaving(true)
    try {
      await api.updateSettings(settings)
      toast.success(t('settingsSaved'))
    } catch (error: any) {
      toast.error(error.message || t('failedToSaveSettings'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleCreateMenuItem = async () => {
    // Require at least ONE name (English OR Arabic) + a price.
    if ((!newMenuItem.nameEn.trim() && !newMenuItem.nameAr.trim()) || !newMenuItem.price) {
      toast.error(t('nameAndPriceRequired'))
      return
    }
    try {
      let imageUrl = newMenuItem.imageUrl
      if (newMenuImageFile) {
        imageUrl = await api.uploadMenuImage(newMenuImageFile)
      }
      await api.createMenuItem({
        // Use English (or Arabic fallback) as the legacy `name` for backward compat.
        name: newMenuItem.nameEn.trim() || newMenuItem.nameAr.trim(),
        description: newMenuItem.descriptionEn.trim() || newMenuItem.descriptionAr.trim(),
        nameEn: newMenuItem.nameEn,
        nameAr: newMenuItem.nameAr,
        descriptionEn: newMenuItem.descriptionEn,
        descriptionAr: newMenuItem.descriptionAr,
        price: parseFloat(newMenuItem.price),
        category: newMenuItem.category,
        imageUrl,
      })
      setNewMenuItem({
        name: '',
        nameEn: '',
        nameAr: '',
        description: '',
        descriptionEn: '',
        descriptionAr: '',
        price: '',
        category: 'Main',
        imageUrl: '',
      })
      setNewMenuImageFile(null)
      toast.success(t('menuItemCreated'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToCreateMenuItem'))
    }
  }

  const handleDeleteMenuItem = async (id: string) => {
    try {
      const item = menuItems.find(i => i.id === id)
      if (item?.imageUrl) {
        await api.deleteMenuImage(item.imageUrl)
      }
      await api.deleteMenuItem(id)
      toast.success(t('menuItemDeleted'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToDelete'))
    }
  }

  const handleUpdateMenuItemImage = async (id: string, file: File) => {
    try {
      const item = menuItems.find(i => i.id === id)
      if (item?.imageUrl) {
        await api.deleteMenuImage(item.imageUrl)
      }
      const imageUrl = await api.uploadMenuImage(file)
      await api.updateMenuItem(id, { imageUrl })
      setEditingMenuItemId(null)
      toast.success(t('imageUpdated'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToUploadImage'))
    }
  }

  const handleToggleMenuItemAvailability = async (id: string, currentAvailable: boolean) => {
    try {
      await api.updateMenuItem(id, { available: !currentAvailable })
      toast.success(!currentAvailable ? t('itemNowAvailable') : t('itemNowHidden'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdate'))
    }
  }

  // ===== Category handlers =====
  const handleCreateCategory = async () => {
    if (!newCategory.name.trim()) {
      toast.error(t('categoryNameRequired'))
      return
    }
    try {
      await api.createMenuCategory({
        name: newCategory.name,
        displayName: newCategory.displayName || newCategory.nameEn || newCategory.nameAr || newCategory.name,
        nameEn: newCategory.nameEn,
        nameAr: newCategory.nameAr,
        icon: newCategory.icon,
        color: newCategory.color,
        visible: true,
        sortOrder: categories.length, // append at the end
      })
      setNewCategory({
        name: '',
        nameEn: '',
        nameAr: '',
        displayName: '',
        icon: 'UtensilsCrossed',
        color: CATEGORY_COLOR_OPTIONS[0].classes,
      })
      toast.success(t('categoryCreated'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToCreateCategory'))
    }
  }

  const handleUpdateCategory = async (id: string) => {
    try {
      await api.updateMenuCategory(id, {
        name: editCategoryData.name,
        displayName: editCategoryData.displayName,
        nameEn: editCategoryData.nameEn,
        nameAr: editCategoryData.nameAr,
        icon: editCategoryData.icon,
        color: editCategoryData.color,
      })
      toast.success(t('categoryUpdated'))
      setEditingCategoryId(null)
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdateCategory'))
    }
  }

  const handleDeleteCategory = async (id: string) => {
    try {
      await api.deleteMenuCategory(id)
      toast.success(t('categoryDeleted'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToDeleteCategory'))
    }
  }

  const handleToggleCategoryVisibility = async (category: any) => {
    try {
      await api.updateMenuCategory(category.id, { visible: !category.visible })
      toast.success(!category.visible ? t('itemNowAvailable') : t('itemNowHidden'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdate'))
    }
  }

  const handleMoveCategory = async (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1
    if (newIndex < 0 || newIndex >= categories.length) return
    const reordered = [...categories]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(newIndex, 0, moved)
    // Optimistically update the UI
    setCategories(reordered)
    try {
      await api.reorderMenuCategories(reordered.map(c => c.id))
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdate'))
      fetchData() // revert on failure
    }
  }

  // Count how many menu items use each category (used for the "in use" hint)
  const itemCountByCategory = (categoryName: string) =>
    menuItems.filter(item => item.category === categoryName).length

  const handleCreateReward = async () => {
    // Require at least ONE name (English OR Arabic) + points cost.
    if ((!newReward.nameEn.trim() && !newReward.nameAr.trim()) || !newReward.pointsCost) {
      toast.error(t('nameAndPointsCostRequired'))
      return
    }
    try {
      await api.createReward({
        name: newReward.nameEn.trim() || newReward.nameAr.trim(),
        description: newReward.descriptionEn.trim() || newReward.descriptionAr.trim(),
        nameEn: newReward.nameEn,
        nameAr: newReward.nameAr,
        descriptionEn: newReward.descriptionEn,
        descriptionAr: newReward.descriptionAr,
        pointsCost: parseInt(newReward.pointsCost),
      })
      setNewReward({
        name: '',
        nameEn: '',
        nameAr: '',
        description: '',
        descriptionEn: '',
        descriptionAr: '',
        pointsCost: '',
      })
      toast.success(t('rewardCreated'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToCreateReward'))
    }
  }

  const handleDeleteReward = async (id: string) => {
    try {
      await api.deleteReward(id)
      toast.success(t('rewardDeleted'))
      fetchData()
    } catch (error: any) {
      toast.error(error.message || t('failedToDelete'))
    }
  }

  const handleCreateMission = async () => {
    if (!newMission.title || !newMission.target || !newMission.points) {
      toast.error(t('titleTargetPointsRequired'))
      return
    }
    try {
      const missionData = {
        type: newMission.type,
        title: newMission.title,
        target: parseInt(newMission.target),
        points: parseInt(newMission.points),
      }

      if (newMission.forAll) {
        const result = await api.createMissionForAllCustomers(missionData)
        toast.success(t('missionCreatedFor', { count: result.count }))
      } else {
        if (!newMission.customerId) {
          toast.error(t('selectACustomer'))
          return
        }
        await api.createMissionForCustomer(newMission.customerId, missionData)
        toast.success(t('missionCreated'))
      }
      setNewMission({ type: 'custom', title: '', target: '', points: '', forAll: true, customerId: '' })
      fetchMissions()
    } catch (error: any) {
      toast.error(error.message || t('failedToCreateMission'))
    }
  }

  const handleDeleteMission = async (id: string) => {
    try {
      await api.deleteMission(id)
      toast.success(t('missionDeleted'))
      fetchMissions()
    } catch (error: any) {
      toast.error(error.message || t('failedToDeleteMission'))
    }
  }

  const handleEditMission = async (id: string) => {
    try {
      await api.updateMission(id, {
        title: editMissionData.title || undefined,
        target: editMissionData.target ? parseInt(editMissionData.target) : undefined,
        points: editMissionData.points ? parseInt(editMissionData.points) : undefined,
      })
      toast.success(t('missionUpdated'))
      setEditingMission(null)
      fetchMissions()
    } catch (error: any) {
      toast.error(error.message || t('failedToUpdateMission'))
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-main flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
      </div>
    )
  }

  const renderAnalytics = () => {
    if (!analytics) return null

    const visitData: any[] = []
    const dayMap: Record<string, number> = {}
    for (const v of analytics.recentVisits || []) {
      const day = new Date(v.createdAt || v.created_at).toLocaleDateString('en-US', { weekday: 'short' })
      dayMap[day] = (dayMap[day] || 0) + 1
    }
    for (const [day, count] of Object.entries(dayMap)) {
      visitData.push({ name: day, visits: count })
    }
    if (visitData.length === 0) {
      visitData.push({ name: 'Mon', visits: 0 }, { name: 'Tue', visits: 0 }, { name: 'Wed', visits: 3 })
    }

    const gameData = Object.entries(analytics.gameDistribution || {}).map(([name, value]) => ({
      name: name.replace(/_/g, ' '),
      value: value as number,
    }))
    if (gameData.length === 0) {
      gameData.push({ name: 'burger catch', value: 5 }, { name: 'coffee shooter', value: 3 }, { name: 'grand wheel', value: 2 })
    }

    return (
      <div className="space-y-6">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-purple-400" />
          {t('analytics')}
        </h2>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: t('totalUsers'), value: analytics.totalUsers, icon: Users, color: 'from-purple-500/20 to-indigo-500/20', textColor: 'text-purple-400' },
            { label: t('pointsInCirculation'), value: analytics.pointsInCirculation?.toLocaleString(), icon: Coins, color: 'from-yellow-500/20 to-amber-500/20', textColor: 'text-yellow-400' },
            { label: t('totalVisits'), value: analytics.totalVisits, icon: ShoppingBag, color: 'from-emerald-500/20 to-teal-500/20', textColor: 'text-emerald-400' },
            { label: t('gamesPlayed'), value: analytics.totalGamesPlayed, icon: Gamepad2, color: 'from-pink-500/20 to-rose-500/20', textColor: 'text-pink-400' },
          ].map(stat => (
            <Card key={stat.label} className="glass-card border-0">
              <CardContent className="p-4">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center mb-2`}>
                  <stat.icon className={`w-5 h-5 ${stat.textColor}`} />
                </div>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{t('visitsLast7Days')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={visitData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={12} />
                  <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} />
                  <Tooltip
                    contentStyle={{ background: 'rgba(15,12,41,0.95)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: '8px' }}
                    labelStyle={{ color: '#a855f7' }}
                  />
                  <Bar dataKey="visits" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{t('gameDistribution')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={gameData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {gameData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: 'rgba(15,12,41,0.95)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: '8px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <Card className="glass-card border-0">
            <CardContent className="p-4 text-center">
              <p className="text-xs text-muted-foreground">{t('totalRedemptions')}</p>
              <p className="text-2xl font-bold text-pink-400">{analytics.totalRedemptions}</p>
            </CardContent>
          </Card>
          <Card className="glass-card border-0">
            <CardContent className="p-4 text-center">
              <p className="text-xs text-muted-foreground">{t('pointsRedeemed')}</p>
              <p className="text-2xl font-bold text-orange-400">{analytics.totalRedemptionPoints?.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card className="glass-card border-0">
            <CardContent className="p-4 text-center">
              <p className="text-xs text-muted-foreground">{t('netGameRevenue')}</p>
              <p className="text-2xl font-bold text-emerald-400">{(analytics.totalGameCosts - analytics.totalGameWinnings)?.toLocaleString()}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const renderSettings = () => (
    <div className="space-y-6">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <Settings className="w-5 h-5 text-purple-400" />
        {t('settings')}
      </h2>

      {/* Points & Currency */}
      <Card className="glass-card border-0">
        <CardContent className="p-6 space-y-6">
          <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
            <Coins className="w-4 h-4 text-yellow-400" />
            {t('pointsSystem')}
          </h3>
          <div className="space-y-2">
            <Label className="text-muted-foreground">{t('pointsPerDollar')}</Label>
            <Input
              type="number"
              value={settings.points_per_currency || '1'}
              onChange={e => setSettings(prev => ({ ...prev, points_per_currency: e.target.value }))}
              className="glass-input h-11"
            />
          </div>
        </CardContent>
      </Card>

      {/* Game Settings */}
      <Card className="glass-card border-0">
        <CardContent className="p-6 space-y-6">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-purple-400" />
              {t('gameSettings')}
            </h3>
            <span className="text-[11px] text-muted-foreground flex items-center gap-1">
              <EyeOff className="w-3 h-3" />
              {t('toggleVisibilityHint')}
            </span>
          </div>

          {ALL_GAME_KEYS.map(game => {
            const info = GAME_INFO[game]
            const enabledKey = `game_enabled_${game}`
            // Default to visible (true) when the setting has not been saved yet
            const isVisible = settings[enabledKey] !== 'false'
            return (
              <div key={game} className="glass-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl shrink-0">{info?.icon || '🎮'}</span>
                    <h4 className="font-semibold text-sm truncate">{info?.label || game}</h4>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Label htmlFor={`sw-${game}`} className="text-[11px] text-muted-foreground flex items-center gap-1">
                      {isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {isVisible ? t('visible') : t('hidden')}
                    </Label>
                    <Switch
                      id={`sw-${game}`}
                      checked={isVisible}
                      onCheckedChange={checked => setSettings(prev => ({ ...prev, [enabledKey]: checked ? 'true' : 'false' }))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">{t('entryCostPts')}</Label>
                    <Input
                      type="number"
                      value={settings[`game_cost_${game}`] || ''}
                      onChange={e => setSettings(prev => ({ ...prev, [`game_cost_${game}`]: e.target.value }))}
                      className="glass-input h-10"
                      placeholder="50"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">{t('maxWinPts')}</Label>
                    <Input
                      type="number"
                      value={settings[`game_max_win_${game}`] || ''}
                      onChange={e => setSettings(prev => ({ ...prev, [`game_max_win_${game}`]: e.target.value }))}
                      className="glass-input h-10"
                      placeholder="200"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">{t('cooldownDays')}</Label>
                    <Input
                      type="number"
                      value={settings[`game_cooldown_${game}`] || ''}
                      onChange={e => setSettings(prev => ({ ...prev, [`game_cooldown_${game}`]: e.target.value }))}
                      className="glass-input h-10"
                      placeholder="7"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">{t('minWinPts')}</Label>
                    <Input
                      type="number"
                      value={settings[`game_min_win_${game}`] || ''}
                      onChange={e => setSettings(prev => ({ ...prev, [`game_min_win_${game}`]: e.target.value }))}
                      className="glass-input h-10"
                      placeholder="10"
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* ===== Game Prize Configuration (Grand Wheel segments + Lucky Scratch prizes) ===== */}
      <Card className="glass-card border-0">
        <CardContent className="p-6 space-y-6">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              {t('gamePrizeConfig')}
            </h3>
            <p className="text-[11px] text-muted-foreground leading-relaxed">{t('gamePrizeConfigDesc')}</p>
          </div>

          {gameConfigLoading ? (
            <div className="glass-card p-6 text-center">
              <div className="w-6 h-6 mx-auto border-2 border-white/20 border-t-amber-400 rounded-full animate-spin" />
              <p className="text-xs text-muted-foreground mt-2">{t('loadingGameConfig')}</p>
            </div>
          ) : (
            <>
              {/* ---------- Grand Wheel Segments ---------- */}
              <div className="space-y-3 rounded-xl border border-white/10 p-3 bg-black/10">
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold flex items-center gap-2">
                    <span className="text-base">🎡</span>
                    {t('grandWheelConfig')}
                  </h4>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">{t('grandWheelConfigDesc')}</p>
                </div>

                <div className="space-y-2">
                  {/* Header row (labels only — hidden on small screens) */}
                  <div className="hidden sm:grid grid-cols-[1fr_90px_70px_40px] gap-2 px-1">
                    <Label className="text-[10px] text-muted-foreground">{t('segmentLabel')}</Label>
                    <Label className="text-[10px] text-muted-foreground">{t('segmentValue')}</Label>
                    <Label className="text-[10px] text-muted-foreground">{t('segmentColor')}</Label>
                    <span />
                  </div>

                  {grandWheelSegments.map((seg, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_90px_70px_40px] gap-2 items-center">
                      <div className="space-y-0.5">
                        <Label className="text-[9px] text-muted-foreground sm:hidden">{t('segmentLabel')}</Label>
                        <Input
                          value={seg.label}
                          onChange={e => {
                            const next = [...grandWheelSegments]
                            next[idx] = { ...next[idx], label: e.target.value }
                            setGrandWheelSegments(next)
                          }}
                          className="glass-input h-9 text-xs"
                          placeholder="0"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <Label className="text-[9px] text-muted-foreground sm:hidden">{t('segmentValue')}</Label>
                        <Input
                          type="number"
                          value={seg.value}
                          onChange={e => {
                            const next = [...grandWheelSegments]
                            next[idx] = { ...next[idx], value: parseInt(e.target.value) || 0 }
                            setGrandWheelSegments(next)
                          }}
                          className="glass-input h-9 text-xs"
                          placeholder="0"
                        />
                      </div>
                      <div className="space-y-0.5 flex items-center gap-1">
                        <Input
                          type="color"
                          value={seg.color}
                          onChange={e => {
                            const next = [...grandWheelSegments]
                            next[idx] = { ...next[idx], color: e.target.value }
                            setGrandWheelSegments(next)
                          }}
                          className="glass-input h-9 w-full p-1 cursor-pointer"
                          aria-label={t('segmentColor')}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        onClick={() => {
                          if (grandWheelSegments.length <= 2) {
                            toast.error('Wheel needs at least 2 segments')
                            return
                          }
                          setGrandWheelSegments(grandWheelSegments.filter((_, i) => i !== idx))
                        }}
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="glass-button h-8 text-xs"
                    onClick={() => setGrandWheelSegments([
                      ...grandWheelSegments,
                      { label: '0', value: 0, color: '#374151' },
                    ])}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    {t('addSegment')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="glass-button h-8 text-xs"
                    onClick={() => {
                      setGrandWheelSegments(DEFAULT_GRAND_WHEEL_SEGMENTS)
                      toast.info(t('gameConfigReset'))
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1" />
                    {t('resetToDefaults')}
                  </Button>
                  <Button
                    size="sm"
                    className="glass-button-success h-8 text-xs ml-auto"
                    disabled={savingGameConfig === 'grand_wheel'}
                    onClick={handleSaveGrandWheelConfig}
                  >
                    {savingGameConfig === 'grand_wheel' ? (
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5 mr-1" />
                    )}
                    {t('saveGrandWheelConfig')}
                  </Button>
                </div>
              </div>

              {/* ---------- Lucky Scratch Prizes ---------- */}
              <div className="space-y-3 rounded-xl border border-white/10 p-3 bg-black/10">
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold flex items-center gap-2">
                    <span className="text-base">🎟️</span>
                    {t('luckyScratchConfig')}
                  </h4>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">{t('luckyScratchConfigDesc')}</p>
                </div>

                <div className="space-y-2">
                  {/* Header row */}
                  <div className="hidden sm:grid grid-cols-[60px_1fr_90px_90px_40px] gap-2 px-1">
                    <Label className="text-[10px] text-muted-foreground">{t('prizeEmoji')}</Label>
                    <Label className="text-[10px] text-muted-foreground">{t('prizeLabel')}</Label>
                    <Label className="text-[10px] text-muted-foreground">{t('prizeValue')}</Label>
                    <Label className="text-[10px] text-muted-foreground">{t('prizeWeight')}</Label>
                    <span />
                  </div>

                  {luckyScratchPrizes.map((p, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-[60px_1fr_90px_90px_40px] gap-2 items-center">
                      <div className="space-y-0.5">
                        <Label className="text-[9px] text-muted-foreground sm:hidden">{t('prizeEmoji')}</Label>
                        <Input
                          value={p.emoji}
                          onChange={e => {
                            const next = [...luckyScratchPrizes]
                            next[idx] = { ...next[idx], emoji: e.target.value }
                            setLuckyScratchPrizes(next)
                          }}
                          className="glass-input h-9 text-xs text-center"
                          placeholder="🎁"
                          maxLength={4}
                        />
                      </div>
                      <div className="space-y-0.5">
                        <Label className="text-[9px] text-muted-foreground sm:hidden">{t('prizeLabel')}</Label>
                        <Input
                          value={p.label}
                          onChange={e => {
                            const next = [...luckyScratchPrizes]
                            next[idx] = { ...next[idx], label: e.target.value }
                            setLuckyScratchPrizes(next)
                          }}
                          className="glass-input h-9 text-xs"
                          placeholder="Jackpot!"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <Label className="text-[9px] text-muted-foreground sm:hidden">{t('prizeValue')}</Label>
                        <Input
                          type="number"
                          value={p.value}
                          onChange={e => {
                            const next = [...luckyScratchPrizes]
                            next[idx] = { ...next[idx], value: parseInt(e.target.value) || 0 }
                            setLuckyScratchPrizes(next)
                          }}
                          className="glass-input h-9 text-xs"
                          placeholder="0"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <Label className="text-[9px] text-muted-foreground sm:hidden">{t('prizeWeight')}</Label>
                        <Input
                          type="number"
                          value={p.weight}
                          onChange={e => {
                            const next = [...luckyScratchPrizes]
                            next[idx] = { ...next[idx], weight: Math.max(0, parseInt(e.target.value) || 0) }
                            setLuckyScratchPrizes(next)
                          }}
                          className="glass-input h-9 text-xs"
                          placeholder="10"
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        onClick={() => {
                          if (luckyScratchPrizes.length <= 2) {
                            toast.error('Scratch game needs at least 2 prizes')
                            return
                          }
                          setLuckyScratchPrizes(luckyScratchPrizes.filter((_, i) => i !== idx))
                        }}
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                <p className="text-[10px] text-muted-foreground/70 leading-relaxed">{t('prizeWeightHint')}</p>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="glass-button h-8 text-xs"
                    onClick={() => setLuckyScratchPrizes([
                      ...luckyScratchPrizes,
                      { emoji: '🎁', label: 'New Prize', value: 0, weight: 10 },
                    ])}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    {t('addPrize')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="glass-button h-8 text-xs"
                    onClick={() => {
                      setLuckyScratchPrizes(DEFAULT_LUCKY_SCRATCH_PRIZES)
                      toast.info(t('gameConfigReset'))
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1" />
                    {t('resetToDefaults')}
                  </Button>
                  <Button
                    size="sm"
                    className="glass-button-success h-8 text-xs ml-auto"
                    disabled={savingGameConfig === 'lucky_scratch'}
                    onClick={handleSaveLuckyScratchConfig}
                  >
                    {savingGameConfig === 'lucky_scratch' ? (
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5 mr-1" />
                    )}
                    {t('saveLuckyScratchConfig')}
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Button onClick={handleSaveSettings} disabled={isSaving} className="glass-button w-full h-12">
        {isSaving ? (
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            {t('saving')}
          </div>
        ) : (
          <>
            <Save className="w-4 h-4 mr-2" />
            {t('saveAllSettings')}
          </>
        )}
      </Button>
    </div>
  )

  const renderMenuManagement = () => (
    <div className="space-y-6">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <UtensilsCrossed className="w-5 h-5 text-purple-400" />
        {t('menuManagement')}
      </h2>

      {/* ===== Menu Categories Management ===== */}
      <Card className="glass-card border-0">
        <CardContent className="p-4 space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Tag className="w-4 h-4 text-amber-400" />
              {t('menuCategories')}
            </h3>
            <p className="text-[11px] text-muted-foreground leading-relaxed">{t('menuCategoriesDesc')}</p>
            <p className="text-[11px] text-muted-foreground/80 leading-relaxed flex items-center gap-1">
              <EyeOff className="w-3 h-3 shrink-0" />
              {t('categoryVisibilityHint')}
            </p>
          </div>

          {/* Add Category form */}
          <div className="space-y-3 rounded-xl border border-white/10 p-3 bg-black/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">{t('categoryName')}</Label>
                <Input
                  placeholder={t('categoryName')}
                  value={newCategory.name}
                  onChange={e => setNewCategory(prev => ({ ...prev, name: e.target.value }))}
                  className="glass-input h-9 text-xs"
                />
                <p className="text-[9px] text-muted-foreground/70">{t('categoryNameHint')}</p>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">{t('categoryDisplayName')}</Label>
                <Input
                  placeholder={t('categoryDisplayName')}
                  value={newCategory.displayName}
                  onChange={e => setNewCategory(prev => ({ ...prev, displayName: e.target.value }))}
                  className="glass-input h-9 text-xs"
                />
                <p className="text-[9px] text-muted-foreground/70">{t('bilingualHint')}</p>
              </div>
            </div>

            {/* Bilingual display names (English / Arabic) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">{t('nameEn')}</Label>
                <Input
                  placeholder={t('nameEnPlaceholder')}
                  value={newCategory.nameEn}
                  onChange={e => setNewCategory(prev => ({ ...prev, nameEn: e.target.value }))}
                  className="glass-input h-9 text-xs"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground">{t('nameAr')}</Label>
                <Input
                  placeholder={t('nameArPlaceholder')}
                  value={newCategory.nameAr}
                  onChange={e => setNewCategory(prev => ({ ...prev, nameAr: e.target.value }))}
                  className="glass-input h-9 text-xs"
                  dir="rtl"
                />
              </div>
            </div>

            {/* Icon picker */}
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">{t('categoryIcon')} — {t('pickIcon')}</Label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_ICON_OPTIONS.map(opt => {
                  const Icon = opt.Icon
                  const isSelected = newCategory.icon === opt.name
                  return (
                    <button
                      key={opt.name}
                      type="button"
                      onClick={() => setNewCategory(prev => ({ ...prev, icon: opt.name }))}
                      title={opt.name}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                        isSelected
                          ? 'bg-amber-500/30 text-amber-300 ring-1 ring-amber-500/50'
                          : 'glass-card text-muted-foreground hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Color picker */}
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">{t('categoryColor')} — {t('pickColor')}</Label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_COLOR_OPTIONS.map(opt => {
                  const isSelected = newCategory.color === opt.classes
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setNewCategory(prev => ({ ...prev, color: opt.classes }))}
                      title={opt.label}
                      className={`h-7 px-2 rounded-lg bg-gradient-to-br ${opt.classes} flex items-center justify-center text-[10px] font-medium text-white/80 transition-all ${
                        isSelected ? 'ring-1 ring-amber-500/60 scale-105' : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <Button onClick={handleCreateCategory} size="sm" className="glass-button-success w-full h-9">
              <Plus className="w-4 h-4 mr-1" />
              {t('createCategory')}
            </Button>
          </div>

          {/* Categories list */}
          <div className="space-y-2">
            {categories.length === 0 && (
              <div className="glass-card p-4 text-center">
                <Tag className="w-6 h-6 text-muted-foreground mx-auto mb-1" />
                <p className="text-xs text-muted-foreground">{t('noCategoriesYet')}</p>
              </div>
            )}

            {categories.map((category, index) => {
              const Icon = resolveCategoryIcon(category.icon)
              const itemCount = itemCountByCategory(category.name)
              const isEditing = editingCategoryId === category.id

              if (isEditing) {
                return (
                  <div key={category.id} className="rounded-xl border border-amber-500/30 p-3 bg-amber-500/5 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">{t('categoryName')}</Label>
                        <Input
                          value={editCategoryData.name}
                          onChange={e => setEditCategoryData(prev => ({ ...prev, name: e.target.value }))}
                          className="glass-input h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">{t('categoryDisplayName')}</Label>
                        <Input
                          value={editCategoryData.displayName}
                          onChange={e => setEditCategoryData(prev => ({ ...prev, displayName: e.target.value }))}
                          className="glass-input h-9 text-xs"
                        />
                      </div>
                    </div>
                    {/* Bilingual display names (English / Arabic) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">{t('nameEn')}</Label>
                        <Input
                          placeholder={t('nameEnPlaceholder')}
                          value={editCategoryData.nameEn}
                          onChange={e => setEditCategoryData(prev => ({ ...prev, nameEn: e.target.value }))}
                          className="glass-input h-9 text-xs"
                          dir="ltr"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">{t('nameAr')}</Label>
                        <Input
                          placeholder={t('nameArPlaceholder')}
                          value={editCategoryData.nameAr}
                          onChange={e => setEditCategoryData(prev => ({ ...prev, nameAr: e.target.value }))}
                          className="glass-input h-9 text-xs"
                          dir="rtl"
                        />
                      </div>
                    </div>
                    {/* Icon picker */}
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">{t('categoryIcon')}</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {CATEGORY_ICON_OPTIONS.map(opt => {
                          const OptIcon = opt.Icon
                          const isSelected = editCategoryData.icon === opt.name
                          return (
                            <button
                              key={opt.name}
                              type="button"
                              onClick={() => setEditCategoryData(prev => ({ ...prev, icon: opt.name }))}
                              title={opt.name}
                              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                                isSelected
                                  ? 'bg-amber-500/30 text-amber-300 ring-1 ring-amber-500/50'
                                  : 'glass-card text-muted-foreground hover:text-white hover:bg-white/5'
                              }`}
                            >
                              <OptIcon className="w-3.5 h-3.5" />
                            </button>
                          )
                        })}
                      </div>
                    </div>
                    {/* Color picker */}
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">{t('categoryColor')}</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {CATEGORY_COLOR_OPTIONS.map(opt => {
                          const isSelected = editCategoryData.color === opt.classes
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => setEditCategoryData(prev => ({ ...prev, color: opt.classes }))}
                              title={opt.label}
                              className={`h-6 px-2 rounded-lg bg-gradient-to-br ${opt.classes} flex items-center justify-center text-[10px] font-medium text-white/80 transition-all ${
                                isSelected ? 'ring-1 ring-amber-500/60 scale-105' : 'opacity-70 hover:opacity-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={() => handleUpdateCategory(category.id)} size="sm" className="glass-button-success h-8 flex-1">
                        <Save className="w-3.5 h-3.5 mr-1" />
                        {t('save')}
                      </Button>
                      <Button onClick={() => setEditingCategoryId(null)} variant="ghost" size="sm" className="h-8 px-3">
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              }

              return (
                <div
                  key={category.id}
                  className={`glass-card p-3 ${!category.visible ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    {/* Icon + color preview */}
                    <div className={`shrink-0 w-9 h-9 rounded-lg bg-gradient-to-br ${category.color || DEFAULT_FALLBACK_COLOR_CLASSES} flex items-center justify-center`}>
                      <Icon className="w-4 h-4 text-white/70" />
                    </div>

                    {/* Name + meta */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-semibold text-sm truncate">{category.displayName || category.name}</h4>
                        {/* Show bilingual names side-by-side so the admin can see
                            exactly what customers see in each locale. */}
                        {(category.nameEn || category.nameAr) && (
                          <div className="flex items-center gap-1">
                            {category.nameEn && (
                              <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-white/10 text-muted-foreground" dir="ltr">
                                EN: {category.nameEn}
                              </Badge>
                            )}
                            {category.nameAr && (
                              <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-white/10 text-muted-foreground" dir="rtl">
                                AR: {category.nameAr}
                              </Badge>
                            )}
                          </div>
                        )}
                        {category.displayName && category.displayName !== category.name && (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-white/10 text-muted-foreground">
                            {category.name}
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-white/10 text-muted-foreground">
                          {t('itemsCount', { count: itemCount })}
                        </Badge>
                      </div>
                    </div>

                    {/* Visibility toggle */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Label className="text-[10px] text-muted-foreground flex items-center gap-1">
                        {category.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span className="hidden sm:inline">{category.visible ? t('categoryVisible') : t('categoryHidden')}</span>
                      </Label>
                      <Switch
                        checked={!!category.visible}
                        onCheckedChange={() => handleToggleCategoryVisibility(category)}
                      />
                    </div>

                    {/* Reorder + edit + delete */}
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
                        disabled={index === 0}
                        onClick={() => handleMoveCategory(index, 'up')}
                        title={t('moveUp')}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
                        disabled={index === categories.length - 1}
                        onClick={() => handleMoveCategory(index, 'down')}
                        title={t('moveDown')}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-amber-400 hover:text-amber-300 hover:bg-amber-500/10"
                        onClick={() => {
                          setEditingCategoryId(category.id)
                          setEditCategoryData({
                            name: category.name,
                            displayName: category.displayName || category.name,
                            nameEn: category.nameEn || category.name_en || '',
                            nameAr: category.nameAr || category.name_ar || '',
                            icon: category.icon || 'UtensilsCrossed',
                            color: category.color || CATEGORY_COLOR_OPTIONS[0].classes,
                          })
                        }}
                        title={t('editCategory')}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        onClick={() => {
                          if (itemCount > 0) {
                            toast.warning(t('categoryInUse', { count: itemCount }))
                          }
                          handleDeleteCategory(category.id)
                        }}
                        title={t('deleteCategory')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Add Menu Item Form */}
      <Card className="glass-card border-0">
        <CardContent className="p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Plus className="w-4 h-4 text-green-400" />
            {t('addMenuItem')}
          </h3>
          <p className="text-[11px] text-muted-foreground/80 leading-relaxed">{t('bilingualHint')}</p>

          {/* Bilingual Name section */}
          <div className="space-y-2 rounded-xl border border-white/10 p-3 bg-black/10">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] uppercase tracking-wider text-amber-300/80">{t('englishSection')}</Label>
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-amber-500/30 text-amber-300">EN</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                placeholder={t('nameEnPlaceholder')}
                value={newMenuItem.nameEn}
                onChange={e => setNewMenuItem(prev => ({ ...prev, nameEn: e.target.value }))}
                className="glass-input h-10"
                dir="ltr"
              />
              <Input
                placeholder={t('price')}
                type="number"
                value={newMenuItem.price}
                onChange={e => setNewMenuItem(prev => ({ ...prev, price: e.target.value }))}
                className="glass-input h-10"
              />
            </div>
            <Textarea
              placeholder={t('descriptionEnPlaceholder')}
              value={newMenuItem.descriptionEn}
              onChange={e => setNewMenuItem(prev => ({ ...prev, descriptionEn: e.target.value }))}
              className="glass-input min-h-16 text-sm"
              dir="ltr"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-white/10 p-3 bg-black/10">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] uppercase tracking-wider text-emerald-300/80">{t('arabicSection')}</Label>
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-emerald-500/30 text-emerald-300">AR</Badge>
            </div>
            <Input
              placeholder={t('nameArPlaceholder')}
              value={newMenuItem.nameAr}
              onChange={e => setNewMenuItem(prev => ({ ...prev, nameAr: e.target.value }))}
              className="glass-input h-10"
              dir="rtl"
            />
            <Textarea
              placeholder={t('descriptionArPlaceholder')}
              value={newMenuItem.descriptionAr}
              onChange={e => setNewMenuItem(prev => ({ ...prev, descriptionAr: e.target.value }))}
              className="glass-input min-h-16 text-sm"
              dir="rtl"
            />
          </div>

          <div className="flex gap-3">
            <select
              value={newMenuItem.category}
              onChange={e => setNewMenuItem(prev => ({ ...prev, category: e.target.value }))}
              className="glass-input h-10 px-3 flex-1"
            >
              {/* Prefer admin-configured categories; fall back to the default list if none configured yet. */}
              {(categories.length > 0 ? categories.map(c => c.name) : DEFAULT_CATEGORY_NAMES).map(c => (
                <option key={c} value={c} className="bg-gray-900">{c}</option>
              ))}
            </select>
          </div>

          {/* Image Upload */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">{t('itemImage')}</Label>
            <input
              ref={menuImageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0]
                if (file) {
                  setNewMenuImageFile(file)
                  const reader = new FileReader()
                  reader.onloadend = () => {
                    setNewMenuItem(prev => ({ ...prev, imageUrl: reader.result as string }))
                  }
                  reader.readAsDataURL(file)
                }
              }}
            />
            <div
              className="border-2 border-dashed border-white/10 rounded-xl p-3 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-purple-500/30 transition-colors"
              onClick={() => menuImageInputRef.current?.click()}
            >
              {newMenuItem.imageUrl ? (
                <div className="relative w-full">
                  <img
                    src={newMenuItem.imageUrl}
                    alt="Preview"
                    className="w-full h-32 object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    className="absolute top-1 right-1 bg-black/60 rounded-full p-1 hover:bg-black/80"
                    onClick={e => {
                      e.stopPropagation()
                      setNewMenuItem(prev => ({ ...prev, imageUrl: '' }))
                      setNewMenuImageFile(null)
                      if (menuImageInputRef.current) menuImageInputRef.current.value = ''
                    }}
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </div>
              ) : (
                <>
                  <ImagePlus className="w-8 h-8 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">{t('clickToUploadImage')}</p>
                  <p className="text-[10px] text-muted-foreground/60">PNG, JPG, WebP (max 5MB)</p>
                </>
              )}
            </div>
          </div>

          <Button onClick={handleCreateMenuItem} className="glass-button-success h-10 w-full">
            <Plus className="w-4 h-4 mr-2" />
            {t('addMenuItem')}
          </Button>
        </CardContent>
      </Card>

      {/* Menu Items List */}
      <ScrollArea className="max-h-[600px]">
        <div className="space-y-3">
          {menuItems.map(item => {
            // Show the bilingual EN/AR values explicitly so the admin can
            // see exactly what customers will see in each locale. Falls back
            // to the legacy `name` / `description` columns if the bilingual
            // values are empty (e.g. for items created before this migration).
            const enName = (item.nameEn ?? item.name_en ?? '').trim() || item.name
            const arName = (item.nameAr ?? item.name_ar ?? '').trim() || item.name
            const enDesc = (item.descriptionEn ?? item.description_en ?? '').trim() || item.description
            const arDesc = (item.descriptionAr ?? item.description_ar ?? '').trim() || item.description

            return (
            <Card key={item.id} className={`glass-card border-0 ${!item.available ? 'opacity-50' : ''}`}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  {/* Item Image */}
                  <div className="relative shrink-0">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={enName}
                        className="w-16 h-16 object-cover rounded-lg"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-white/5 flex items-center justify-center">
                        <ImagePlus className="w-6 h-6 text-muted-foreground/40" />
                      </div>
                    )}
                    {!item.available && (
                      <div className="absolute inset-0 bg-black/50 rounded-lg flex items-center justify-center">
                        <EyeOff className="w-5 h-5 text-white/60" />
                      </div>
                    )}
                  </div>

                  {/* Item Details */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-sm truncate" dir="ltr">{enName}</h4>
                      <Badge variant="outline" className="text-[10px] shrink-0 border-purple-500/30 text-purple-400">
                        {item.category}
                      </Badge>
                    </div>
                    {/* Arabic name (only if different from English) */}
                    {arName && arName !== enName && (
                      <p className="text-xs text-muted-foreground truncate" dir="rtl">{arName}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-0.5 truncate" dir="ltr">{enDesc}</p>
                    {arDesc && arDesc !== enDesc && (
                      <p className="text-[11px] text-muted-foreground/80 truncate" dir="rtl">{arDesc}</p>
                    )}
                    <p className="text-sm font-bold text-green-400 mt-1">{formatCurrencyDefault(item.price)}</p>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`h-8 w-8 ${item.available ? 'text-green-400 hover:text-green-300 hover:bg-green-500/10' : 'text-muted-foreground hover:text-white hover:bg-white/5'}`}
                      onClick={() => handleToggleMenuItemAvailability(item.id, item.available)}
                      title={item.available ? t('hideFromMenu') : t('showInMenu')}
                    >
                      {item.available ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-purple-400 hover:text-purple-300 hover:bg-purple-500/10"
                      onClick={() => {
                        setEditingMenuItemId(item.id)
                        setTimeout(() => editMenuImageInputRef.current?.click(), 0)
                      }}
                      title={t('changeImage')}
                    >
                      <Upload className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                      onClick={() => handleDeleteMenuItem(item.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
            )
          })}
        </div>
      </ScrollArea>

      {/* Hidden file input for editing existing menu item images */}
      <input
        ref={editMenuImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0]
          if (file && editingMenuItemId) {
            handleUpdateMenuItemImage(editingMenuItemId, file)
          }
          // Reset the input so the same file can be selected again
          if (editMenuImageInputRef.current) editMenuImageInputRef.current.value = ''
        }}
      />

      {menuItems.length === 0 && (
        <div className="glass-card p-8 text-center">
          <UtensilsCrossed className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">{t('noMenuItemsYet')}</p>
        </div>
      )}
    </div>
  )

  const renderRewardManagement = () => (
    <div className="space-y-6">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <Gift className="w-5 h-5 text-pink-400" />
        {t('rewardManagement')}
      </h2>

      <Card className="glass-card border-0">
        <CardContent className="p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Plus className="w-4 h-4 text-green-400" />
            {t('addReward')}
          </h3>
          <p className="text-[11px] text-muted-foreground/80 leading-relaxed">{t('bilingualHint')}</p>

          {/* English section */}
          <div className="space-y-2 rounded-xl border border-white/10 p-3 bg-black/10">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] uppercase tracking-wider text-amber-300/80">{t('englishSection')}</Label>
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-amber-500/30 text-amber-300">EN</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                placeholder={t('nameEnPlaceholder')}
                value={newReward.nameEn}
                onChange={e => setNewReward(prev => ({ ...prev, nameEn: e.target.value }))}
                className="glass-input h-10"
                dir="ltr"
              />
              <Input
                placeholder={t('pointsCost')}
                type="number"
                value={newReward.pointsCost}
                onChange={e => setNewReward(prev => ({ ...prev, pointsCost: e.target.value }))}
                className="glass-input h-10"
              />
            </div>
            <Textarea
              placeholder={t('descriptionEnPlaceholder')}
              value={newReward.descriptionEn}
              onChange={e => setNewReward(prev => ({ ...prev, descriptionEn: e.target.value }))}
              className="glass-input min-h-16 text-sm"
              dir="ltr"
            />
          </div>

          {/* Arabic section */}
          <div className="space-y-2 rounded-xl border border-white/10 p-3 bg-black/10">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] uppercase tracking-wider text-emerald-300/80">{t('arabicSection')}</Label>
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-emerald-500/30 text-emerald-300">AR</Badge>
            </div>
            <Input
              placeholder={t('nameArPlaceholder')}
              value={newReward.nameAr}
              onChange={e => setNewReward(prev => ({ ...prev, nameAr: e.target.value }))}
              className="glass-input h-10"
              dir="rtl"
            />
            <Textarea
              placeholder={t('descriptionArPlaceholder')}
              value={newReward.descriptionAr}
              onChange={e => setNewReward(prev => ({ ...prev, descriptionAr: e.target.value }))}
              className="glass-input min-h-16 text-sm"
              dir="rtl"
            />
          </div>

          <Button onClick={handleCreateReward} className="glass-button-success h-10 w-full">
            <Plus className="w-4 h-4 mr-2" />
            {t('addReward')}
          </Button>
        </CardContent>
      </Card>

      <ScrollArea className="max-h-[500px]">
        <div className="space-y-3">
          {rewards.map(reward => {
            // Show bilingual EN/AR values side-by-side so the admin can see
            // exactly what customers will see in each locale. Falls back to
            // the legacy `name` / `description` columns if the bilingual
            // values are empty (e.g. for rewards created before this migration).
            const enName = (reward.nameEn ?? reward.name_en ?? '').trim() || reward.name
            const arName = (reward.nameAr ?? reward.name_ar ?? '').trim() || reward.name
            const enDesc = (reward.descriptionEn ?? reward.description_en ?? '').trim() || reward.description
            const arDesc = (reward.descriptionAr ?? reward.description_ar ?? '').trim() || reward.description

            return (
            <Card key={reward.id} className="glass-card border-0">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex-1 min-w-0 space-y-1">
                  <h4 className="font-semibold text-sm truncate" dir="ltr">{enName}</h4>
                  {arName && arName !== enName && (
                    <p className="text-xs text-muted-foreground truncate" dir="rtl">{arName}</p>
                  )}
                  <p className="text-xs text-muted-foreground truncate" dir="ltr">{enDesc}</p>
                  {arDesc && arDesc !== enDesc && (
                    <p className="text-[11px] text-muted-foreground/80 truncate" dir="rtl">{arDesc}</p>
                  )}
                  <div className="flex items-center gap-1 mt-1">
                    <Coins className="w-3 h-3 text-yellow-400" />
                    <span className="text-sm font-bold text-yellow-400">{reward.pointsCost} pts</span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                  onClick={() => handleDeleteReward(reward.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </CardContent>
            </Card>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )

  const renderMissionManagement = () => (
    <div className="space-y-6">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <Target className="w-5 h-5 text-orange-400" />
        {t('missionManagement')}
      </h2>

      {/* Create Mission */}
      <Card className="glass-card border-0">
        <CardContent className="p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Plus className="w-4 h-4 text-green-400" />
            {t('createMission')}
          </h3>

          <div className="flex gap-2">
            <Button
              size="sm"
              variant={newMission.forAll ? 'default' : 'outline'}
              className={`flex-1 h-9 text-xs ${newMission.forAll ? 'glass-button' : 'glass-input'}`}
              onClick={() => setNewMission(prev => ({ ...prev, forAll: true }))}
            >
              <UsersRound className="w-3.5 h-3.5 mr-1" />
              {t('allCustomers')}
            </Button>
            <Button
              size="sm"
              variant={!newMission.forAll ? 'default' : 'outline'}
              className={`flex-1 h-9 text-xs ${!newMission.forAll ? 'glass-button' : 'glass-input'}`}
              onClick={() => setNewMission(prev => ({ ...prev, forAll: false }))}
            >
              <Users className="w-3.5 h-3.5 mr-1" />
              {t('oneCustomer')}
            </Button>
          </div>

          {!newMission.forAll && (
            <select
              value={newMission.customerId}
              onChange={e => setNewMission(prev => ({ ...prev, customerId: e.target.value }))}
              className="glass-input h-10 px-3 w-full"
            >
              <option value="" className="bg-gray-900">{t('selectCustomer')}</option>
              {allCustomers.map(c => (
                <option key={c.id} value={c.id} className="bg-gray-900">{c.name} ({c.phone})</option>
              ))}
            </select>
          )}

          <Input
            placeholder={t('missionTitle')}
            value={newMission.title}
            onChange={e => setNewMission(prev => ({ ...prev, title: e.target.value }))}
            className="glass-input h-10"
          />

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t('type')}</Label>
              <select
                value={newMission.type}
                onChange={e => setNewMission(prev => ({ ...prev, type: e.target.value }))}
                className="glass-input h-10 px-3 w-full"
              >
                <option value="custom" className="bg-gray-900">{t('custom')}</option>
                <option value="visit_5" className="bg-gray-900">Visit 5</option>
                <option value="visit_10" className="bg-gray-900">Visit 10</option>
                <option value="spend_200" className="bg-gray-900">Spend 200 JOD</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t('target')}</Label>
              <Input
                type="number"
                placeholder="5"
                value={newMission.target}
                onChange={e => setNewMission(prev => ({ ...prev, target: e.target.value }))}
                className="glass-input h-10"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t('pointsReward')}</Label>
              <Input
                type="number"
                placeholder="200"
                value={newMission.points}
                onChange={e => setNewMission(prev => ({ ...prev, points: e.target.value }))}
                className="glass-input h-10"
              />
            </div>
          </div>

          <Button onClick={handleCreateMission} className="glass-button-success h-10 w-full">
            <Plus className="w-4 h-4 mr-2" />
            {newMission.forAll ? t('createForAllCustomers') : t('createMission')}
          </Button>
        </CardContent>
      </Card>

      {/* Missions List */}
      <ScrollArea className="max-h-[500px]">
        <div className="space-y-3">
          {allMissions.length === 0 ? (
            <div className="glass-card p-8 text-center">
              <Target className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">{t('noMissionsYet')}</p>
              <p className="text-xs text-muted-foreground mt-1">{t('createOneAbove')}</p>
            </div>
          ) : (
            allMissions.map(mission => (
              <Card key={mission.id} className="glass-card border-0">
                <CardContent className="p-4">
                  {editingMission === mission.id ? (
                    <div className="space-y-3">
                      <Input
                        value={editMissionData.title}
                        onChange={e => setEditMissionData(prev => ({ ...prev, title: e.target.value }))}
                        className="glass-input h-9"
                        placeholder={t('missionTitle')}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          value={editMissionData.target}
                          onChange={e => setEditMissionData(prev => ({ ...prev, target: e.target.value }))}
                          className="glass-input h-9"
                          placeholder={t('target')}
                        />
                        <Input
                          type="number"
                          value={editMissionData.points}
                          onChange={e => setEditMissionData(prev => ({ ...prev, points: e.target.value }))}
                          className="glass-input h-9"
                          placeholder={t('pointsReward')}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleEditMission(mission.id)} className="glass-button-success flex-1 h-8">
                          <Save className="w-3 h-3 mr-1" /> {t('save')}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingMission(null)} className="h-8">
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-sm">{mission.title}</h4>
                          <Badge variant="outline" className={`text-[10px] shrink-0 ${
                            mission.completed
                              ? 'border-green-500/30 text-green-400'
                              : 'border-amber-500/30 text-amber-400'
                          }`}>
                            {mission.completed ? `✓ ${t('done')}` : `${mission.progress}/${mission.target}`}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {mission.customers?.name || 'Unknown'} ({mission.customers?.phone || '-'})
                        </p>
                        <div className="flex items-center gap-1 mt-1">
                          <Zap className="w-3 h-3 text-yellow-400" />
                          <span className="text-xs font-bold text-yellow-400">{mission.points} pts</span>
                          <span className="text-xs text-muted-foreground ml-2">{t('type')}: {mission.type}</span>
                        </div>
                        {!mission.completed && (
                          <Progress value={(mission.progress / mission.target) * 100} className="h-1.5 mt-2" />
                        )}
                      </div>
                      <div className="flex items-center gap-1 ml-3">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-purple-400 hover:text-purple-300 hover:bg-purple-500/10"
                          onClick={() => {
                            setEditingMission(mission.id)
                            setEditMissionData({
                              title: mission.title,
                              target: String(mission.target),
                              points: String(mission.points),
                            })
                          }}
                        >
                          <Edit3 className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          onClick={() => handleDeleteMission(mission.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  )

  const renderAppointmentManagement = () => {
    const filteredAppts = apptFilter === 'all'
      ? appointments
      : appointments.filter(a => a.status === apptFilter)

    const statusBadge = (status: string) => {
      const map: Record<string, { label: string; className: string }> = {
        pending:    { label: t('appointmentStatusPending'),    className: 'border-amber-500/30 text-amber-400' },
        confirmed:  { label: t('appointmentStatusConfirmed'),  className: 'border-blue-500/30 text-blue-400' },
        completed:  { label: t('appointmentStatusCompleted'),  className: 'border-green-500/30 text-green-400' },
        cancelled:  { label: t('appointmentStatusCancelled'),  className: 'border-red-500/30 text-red-400' },
        no_show:    { label: t('appointmentStatusNoShow'),      className: 'border-gray-500/30 text-gray-400' },
      }
      const cfg = map[status] || map.pending
      return <Badge variant="outline" className={`text-[9px] ${cfg.className}`}>{cfg.label}</Badge>
    }

    const renderClinicForm = (data: any, setData: any, isEdit: boolean) => (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">{t('clinicName')}</Label>
            <Input
              value={data.name}
              onChange={e => setData({ ...data, name: e.target.value })}
              className="glass-input h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">{t('clinicPhone')}</Label>
            <Input
              value={data.phone}
              onChange={e => setData({ ...data, phone: e.target.value })}
              className="glass-input h-9 text-xs"
              dir="ltr"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">{t('clinicNameEn')}</Label>
            <Input
              value={data.nameEn}
              onChange={e => setData({ ...data, nameEn: e.target.value })}
              className="glass-input h-9 text-xs"
              dir="ltr"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">{t('clinicNameAr')}</Label>
            <Input
              value={data.nameAr}
              onChange={e => setData({ ...data, nameAr: e.target.value })}
              className="glass-input h-9 text-xs"
              dir="rtl"
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground">{t('clinicAddress')}</Label>
          <Input
            value={data.address}
            onChange={e => setData({ ...data, address: e.target.value })}
            className="glass-input h-9 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[10px] text-muted-foreground">{t('clinicWorkingHours')} <span className="text-muted-foreground/60">— {t('clinicHoursHint')}</span></Label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const).map(day => (
              <div key={day} className="space-y-1">
                <Label className="text-[9px] text-muted-foreground">{t(day)}</Label>
                <Input
                  value={data[day]}
                  onChange={e => setData({ ...data, [day]: e.target.value })}
                  className="glass-input h-8 text-xs"
                  placeholder="09:00-17:00"
                  dir="ltr"
                />
              </div>
            ))}
            <div className="space-y-1">
              <Label className="text-[9px] text-muted-foreground">{t('clinicSlotDuration')}</Label>
              <Input
                type="number"
                value={data.slotDuration}
                onChange={e => setData({ ...data, slotDuration: e.target.value })}
                className="glass-input h-8 text-xs"
                placeholder="30"
              />
            </div>
          </div>
        </div>
      </div>
    )

    return (
      <div className="space-y-6">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-purple-400" />
          {t('appointmentManagement')}
        </h2>

        {/* ===== All Appointments ===== */}
        <Card className="glass-card border-0">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-semibold">{t('allAppointments')}</h3>
              <select
                value={apptFilter}
                onChange={e => setApptFilter(e.target.value)}
                className="glass-input h-8 px-2 text-xs"
              >
                <option value="all" className="bg-gray-900">{t('allStatuses')}</option>
                <option value="pending" className="bg-gray-900">{t('appointmentStatusPending')}</option>
                <option value="confirmed" className="bg-gray-900">{t('appointmentStatusConfirmed')}</option>
                <option value="completed" className="bg-gray-900">{t('appointmentStatusCompleted')}</option>
                <option value="cancelled" className="bg-gray-900">{t('appointmentStatusCancelled')}</option>
                <option value="no_show" className="bg-gray-900">{t('appointmentStatusNoShow')}</option>
              </select>
            </div>

            <ScrollArea className="max-h-[500px]">
              <div className="space-y-2">
                {filteredAppts.length === 0 ? (
                  <div className="glass-card p-6 text-center">
                    <CalendarClock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">{t('noAppointments')}</p>
                  </div>
                ) : (
                  filteredAppts.map(appt => {
                    const clinicName = appt.clinic ? (locale === 'ar' ? (appt.clinic.name_ar || appt.clinic.name_en || appt.clinic.name) : (appt.clinic.name_en || appt.clinic.name)) : ''
                    const serviceName = appt.service ? (locale === 'ar' ? (appt.service.name_ar || appt.service.name_en || appt.service.name) : (appt.service.name_en || appt.service.name)) : t('noService')
                    const customerName = appt.customer?.name || '—'
                    const customerPhone = appt.customer?.phone || ''
                    return (
                      <div key={appt.id} className="glass-card p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-semibold">{customerName}</p>
                              {customerPhone && <span className="text-[11px] text-muted-foreground" dir="ltr">{customerPhone}</span>}
                              {statusBadge(appt.status)}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{clinicName} · {serviceName}</p>
                            <p className="text-xs text-muted-foreground" dir="ltr">
                              {appt.appointment_date} · {String(appt.appointment_time).slice(0, 5)}
                            </p>
                            {appt.notes && (
                              <p className="text-[11px] text-muted-foreground/70 italic truncate">"{appt.notes}"</p>
                            )}
                            {appt.status === 'completed' && appt.points_awarded > 0 && (
                              <Badge variant="outline" className="text-[9px] border-green-500/30 text-green-400">
                                +{appt.points_awarded} pts
                              </Badge>
                            )}
                          </div>
                          {/* Actions */}
                          <div className="flex flex-wrap gap-1 shrink-0">
                            {appt.status === 'pending' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                                onClick={() => handleConfirmAppointment(appt.id)}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                {t('confirmAppointment')}
                              </Button>
                            )}
                            {(appt.status === 'pending' || appt.status === 'confirmed') && (
                              <>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-xs text-green-400 hover:text-green-300 hover:bg-green-500/10"
                                  onClick={() => handleCompleteAppointment(appt.id)}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                  {t('completeAppointment')}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-xs text-gray-400 hover:text-gray-300 hover:bg-gray-500/10"
                                  onClick={() => handleMarkNoShow(appt.id)}
                                >
                                  {t('markNoShow')}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                  onClick={() => handleCancelAppointment(appt.id)}
                                >
                                  <XCircle className="w-3.5 h-3.5 mr-1" />
                                  {t('appointmentStatusCancelled')}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* ===== Clinics Management ===== */}
        <Card className="glass-card border-0">
          <CardContent className="p-4 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-400" />
                {t('clinicsManagement')}
              </h3>
              <p className="text-[11px] text-muted-foreground leading-relaxed">{t('clinicsManagementDesc')}</p>
            </div>

            {/* Add Clinic Form */}
            <div className="space-y-3 rounded-xl border border-white/10 p-3 bg-black/10">
              {renderClinicForm(newClinic, setNewClinic, false)}
              <Button onClick={handleCreateClinic} size="sm" className="glass-button-success w-full h-9">
                <Plus className="w-4 h-4 mr-1" />
                {t('addClinic')}
              </Button>
            </div>

            {/* Clinics List */}
            <div className="space-y-2">
              {clinics.length === 0 ? (
                <div className="glass-card p-4 text-center">
                  <MapPin className="w-6 h-6 text-muted-foreground mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">{t('noClinicsYet')}</p>
                </div>
              ) : (
                clinics.map(clinic => {
                  const isEditing = editingClinicId === clinic.id
                  const wh = clinic.working_hours || {}
                  if (isEditing && editClinicData) {
                    return (
                      <div key={clinic.id} className="rounded-xl border border-amber-500/30 p-3 bg-amber-500/5 space-y-2">
                        {renderClinicForm(editClinicData, setEditClinicData, true)}
                        <div className="flex gap-2">
                          <Button onClick={() => handleUpdateClinic(clinic.id)} size="sm" className="glass-button-success h-8 flex-1">
                            <Save className="w-3.5 h-3.5 mr-1" />
                            {t('save')}
                          </Button>
                          <Button onClick={() => { setEditingClinicId(null); setEditClinicData(null) }} variant="ghost" size="sm" className="h-8 px-3">
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    )
                  }
                  const name = locale === 'ar' ? (clinic.name_ar || clinic.name_en || clinic.name) : (clinic.name_en || clinic.name)
                  const dayLabels = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
                  return (
                    <div key={clinic.id} className="glass-card p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-semibold text-sm">{name}</h4>
                            {!clinic.visible && (
                              <Badge variant="outline" className="text-[9px] border-gray-500/30 text-gray-400">{t('clinicHidden')}</Badge>
                            )}
                          </div>
                          {clinic.address && (
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{clinic.address}</span>
                            </p>
                          )}
                          {clinic.phone && (
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span dir="ltr">{clinic.phone}</span>
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1 mt-1">
                            {dayLabels.map(day => (
                              <span key={day} className={`text-[9px] px-1.5 py-0.5 rounded ${wh[day] ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-500'}`}>
                                {t(day)}: {wh[day] || t('clinicClosed')}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-amber-400 hover:text-amber-300 hover:bg-amber-500/10"
                            onClick={() => {
                              setEditingClinicId(clinic.id)
                              setEditClinicData({
                                name: clinic.name || '',
                                nameEn: clinic.name_en || '',
                                nameAr: clinic.name_ar || '',
                                address: clinic.address || '',
                                phone: clinic.phone || '',
                                sun: wh.sun || '',
                                mon: wh.mon || '',
                                tue: wh.tue || '',
                                wed: wh.wed || '',
                                thu: wh.thu || '',
                                fri: wh.fri || '',
                                sat: wh.sat || '',
                                slotDuration: String(clinic.slot_duration_minutes || 30),
                              })
                            }}
                            title={t('editClinic')}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                            onClick={() => handleDeleteClinic(clinic.id)}
                            title={t('deleteClinic')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const renderContent = () => {
    switch (adminView) {
      case 'analytics': return renderAnalytics()
      case 'settings': return renderSettings()
      case 'appointments': return renderAppointmentManagement()
      case 'menu': return renderMenuManagement()
      case 'rewards': return renderRewardManagement()
      case 'missions': return renderMissionManagement()
    }
  }

  return (
    <div className="min-h-screen bg-gradient-main flex flex-col">
      {/* Header */}
      <header className="glass-card rounded-none border-x-0 border-t-0 px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center">
            <Award className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold">{t('adminPanel')}</h1>
            <p className="text-[10px] text-muted-foreground">{t('management')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <Button variant="ghost" size="icon" onClick={logout} className="h-9 w-9 text-muted-foreground hover:text-white">
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 p-4 pb-24 overflow-y-auto">
        {renderContent()}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 glass-card rounded-none border-x-0 border-b-0 px-1 py-2 z-50">
        <div className="flex items-center justify-around">
          {adminNavItems.map(item => {
            const Icon = item.icon
            const isActive = adminView === item.key
            return (
              <button
                key={item.key}
                onClick={() => setAdminView(item.key)}
                className={`mobile-nav-item relative flex flex-col items-center gap-1 px-2 py-2 rounded-xl transition-all ${
                  isActive ? 'active text-purple-400' : 'text-muted-foreground hover:text-white/70'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[9px] font-medium">{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
