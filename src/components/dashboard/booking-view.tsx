'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAuthStore } from '@/store/auth-store'
import { useT } from '@/lib/i18n'
import { localizedName } from '@/lib/i18n/bilingual'
import { formatCurrency } from '@/lib/currency'
import { api } from '@/lib/api'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { CalendarClock, MapPin, Phone, CheckCircle2, XCircle, Clock, ChevronRight, ChevronLeft } from 'lucide-react'
import { toast } from 'sonner'

// Generate the next 14 days as bookable date options (skips today's
// past times implicitly via getAvailableSlots).
function getBookableDates(): { iso: string; label: string; weekday: string }[] {
  const days: { iso: string; label: string; weekday: string }[] = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (let i = 0; i < 14; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() + i)
    const iso = d.toISOString().slice(0, 10)
    const label = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
    const weekday = d.toLocaleDateString(undefined, { weekday: 'short' })
    days.push({ iso, label, weekday })
  }
  return days
}

interface BookingViewProps {
  onRefresh: () => void
}

export function BookingView({ onRefresh }: BookingViewProps) {
  const { user, updateUser } = useAuthStore()
  const { t, locale } = useT()

  // Booking form state
  const [clinics, setClinics] = useState<any[]>([])
  const [services, setServices] = useState<any[]>([])
  const [selectedClinic, setSelectedClinic] = useState<string>('')
  const [selectedService, setSelectedService] = useState<string>('')
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [selectedTime, setSelectedTime] = useState<string>('')
  const [notes, setNotes] = useState('')
  const [slots, setSlots] = useState<string[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [isBooking, setIsBooking] = useState(false)

  // My appointments state
  const [myAppointments, setMyAppointments] = useState<any[]>([])
  const [loadingAppts, setLoadingAppts] = useState(true)

  const bookableDates = getBookableDates()

  // Load clinics + services + my appointments on mount
  useEffect(() => {
    Promise.all([
      api.getClinics(),
      api.getMenu(), // reuses menu_items as the services list
      api.getMyAppointments(),
    ])
      .then(([clinicsData, menuData, apptsData]) => {
        setClinics(clinicsData.clinics || [])
        setServices(menuData.menuItems || [])
        setMyAppointments(apptsData.appointments || [])
      })
      .catch(err => {
        console.error('Failed to load booking data:', err)
        toast.error(err.message || t('bookingFailed'))
      })
      .finally(() => setLoadingAppts(false))
  }, [])

  // Fetch available slots when clinic or date changes
  const fetchSlots = useCallback(async (clinicId: string, date: string) => {
    if (!clinicId || !date) {
      setSlots([])
      return
    }
    setSlotsLoading(true)
    setSelectedTime('')
    try {
      const { slots: available } = await api.getAvailableSlots(clinicId, date)
      setSlots(available)
    } catch (err: any) {
      console.error('Failed to fetch slots:', err)
      setSlots([])
    } finally {
      setSlotsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedClinic && selectedDate) {
      fetchSlots(selectedClinic, selectedDate)
    } else {
      setSlots([])
    }
  }, [selectedClinic, selectedDate, fetchSlots])

  const handleConfirmBooking = async () => {
    if (!selectedClinic || !selectedDate || !selectedTime) {
      toast.error(t('bookingFailed'))
      return
    }
    setIsBooking(true)
    try {
      await api.createAppointment({
        clinicId: selectedClinic,
        serviceId: selectedService || undefined,
        date: selectedDate,
        time: selectedTime,
        notes,
      })
      toast.success(t('bookingConfirmed'))
      // Reset form
      setSelectedTime('')
      setNotes('')
      // Refresh my appointments
      const { appointments } = await api.getMyAppointments()
      setMyAppointments(appointments)
      // Refresh available slots (the just-booked slot is now taken)
      if (selectedClinic && selectedDate) {
        fetchSlots(selectedClinic, selectedDate)
      }
      onRefresh()
    } catch (err: any) {
      toast.error(err.message || t('bookingFailed'))
    } finally {
      setIsBooking(false)
    }
  }

  const handleCancelAppointment = async (id: string) => {
    try {
      await api.cancelAppointment(id)
      toast.success(t('appointmentCancelled'))
      const { appointments } = await api.getMyAppointments()
      setMyAppointments(appointments)
      // Refresh slots in case the cancelled slot is now available
      if (selectedClinic && selectedDate) {
        fetchSlots(selectedClinic, selectedDate)
      }
    } catch (err: any) {
      toast.error(err.message || t('failedToCancel'))
    }
  }

  const statusBadge = (status: string) => {
    const map: Record<string, { label: string; className: string }> = {
      pending:    { label: t('appointmentStatusPending'),    className: 'border-amber-500/30 text-amber-400' },
      confirmed:  { label: t('appointmentStatusConfirmed'),  className: 'border-blue-500/30 text-blue-400' },
      completed:  { label: t('appointmentStatusCompleted'),  className: 'border-green-500/30 text-green-400' },
      cancelled:  { label: t('appointmentStatusCancelled'),  className: 'border-red-500/30 text-red-400' },
      no_show:    { label: t('appointmentStatusNoShow'),      className: 'border-gray-500/30 text-gray-400' },
    }
    const cfg = map[status] || map.pending
    return <Badge variant="outline" className={`text-[10px] ${cfg.className}`}>{cfg.label}</Badge>
  }

  const today = new Date().toISOString().slice(0, 10)
  const upcomingAppts = myAppointments.filter(a => a.appointment_date >= today && a.status !== 'cancelled' && a.status !== 'completed')
  const pastAppts = myAppointments.filter(a => a.appointment_date < today || a.status === 'cancelled' || a.status === 'completed')

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-purple-400" />
          {t('bookAppointment')}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">{t('appointmentsDesc')}</p>
        <p className="text-[11px] text-muted-foreground/70 mt-1">{t('bookingBonusHint')}</p>
      </div>

      {/* ===== Booking Form ===== */}
      <Card className="glass-card border-0">
        <CardContent className="p-4 space-y-5">
          {/* 1. Clinic picker */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">{t('chooseClinic')}</Label>
            {clinics.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t('noClinicsYet')}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {clinics.map(clinic => {
                  const isSelected = selectedClinic === clinic.id
                  const name = localizedName(clinic, locale)
                  return (
                    <button
                      key={clinic.id}
                      type="button"
                      onClick={() => setSelectedClinic(clinic.id)}
                      className={`text-start rounded-xl p-3 border transition-all ${
                        isSelected
                          ? 'border-purple-500/60 bg-purple-500/10'
                          : 'border-white/10 bg-black/10 hover:border-white/20'
                      }`}
                    >
                      <p className="text-sm font-semibold truncate">{name}</p>
                      {clinic.address && (
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{clinic.address}</span>
                        </p>
                      )}
                      {clinic.phone && (
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span dir="ltr">{clinic.phone}</span>
                        </p>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* 2. Service picker (optional) */}
          {selectedClinic && services.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('chooseService')}</Label>
              <select
                value={selectedService}
                onChange={e => setSelectedService(e.target.value)}
                className="glass-input h-10 px-3 w-full text-sm"
              >
                <option value="" className="bg-gray-900">{t('noService')}</option>
                {services.map(s => (
                  <option key={s.id} value={s.id} className="bg-gray-900">
                    {localizedName(s, locale)} — {formatCurrency(s.price, locale)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 3. Date picker */}
          {selectedClinic && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('chooseDate')}</Label>
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
                {bookableDates.map(d => {
                  const isSelected = selectedDate === d.iso
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setSelectedDate(d.iso)}
                      className={`shrink-0 rounded-xl px-3 py-2 border text-center min-w-[64px] transition-all ${
                        isSelected
                          ? 'border-purple-500/60 bg-purple-500/10 text-white'
                          : 'border-white/10 bg-black/10 text-muted-foreground hover:border-white/20'
                      }`}
                    >
                      <p className="text-[10px] uppercase">{d.weekday}</p>
                      <p className="text-sm font-semibold">{d.label}</p>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 4. Time slots */}
          {selectedClinic && selectedDate && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('availableSlots')}</Label>
              {slotsLoading ? (
                <p className="text-xs text-muted-foreground animate-pulse">{t('loadingSlots')}</p>
              ) : slots.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t('noSlotsAvailable')}</p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {slots.map(slot => {
                    const isSelected = selectedTime === slot
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedTime(slot)}
                        className={`rounded-lg py-2 text-sm font-medium border transition-all ${
                          isSelected
                            ? 'border-purple-500/60 bg-purple-500/20 text-white'
                            : 'border-white/10 bg-black/10 text-muted-foreground hover:border-white/20 hover:text-white'
                        }`}
                        dir="ltr"
                      >
                        {slot}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. Notes */}
          {selectedClinic && selectedDate && selectedTime && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('notes')}</Label>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder={t('notesPlaceholder')}
                className="glass-input min-h-16 text-sm"
              />
            </div>
          )}

          {/* 6. Confirm */}
          <Button
            onClick={handleConfirmBooking}
            disabled={!selectedClinic || !selectedDate || !selectedTime || isBooking}
            className="glass-button-success w-full h-11"
          >
            {isBooking ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                {t('booking')}
              </div>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                {t('confirmBooking')}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* ===== My Appointments ===== */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Clock className="w-4 h-4 text-purple-400" />
          {t('myAppointments')}
        </h3>

        {loadingAppts ? (
          <div className="glass-card p-6 text-center">
            <div className="w-6 h-6 mx-auto border-2 border-white/20 border-t-purple-400 rounded-full animate-spin" />
          </div>
        ) : myAppointments.length === 0 ? (
          <div className="glass-card p-6 text-center">
            <CalendarClock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">{t('noAppointmentsYet')}</p>
          </div>
        ) : (
          <>
            {upcomingAppts.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] text-muted-foreground uppercase tracking-wider">{t('upcoming')}</p>
                {upcomingAppts.map(appt => {
                  const clinicName = appt.clinic ? localizedName(appt.clinic, locale) : ''
                  const serviceName = appt.service ? localizedName(appt.service, locale) : t('noService')
                  return (
                    <Card key={appt.id} className="glass-card border-0">
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-semibold truncate">{clinicName}</p>
                              {statusBadge(appt.status)}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {serviceName}
                            </p>
                            <p className="text-xs text-muted-foreground flex items-center gap-2" dir="ltr">
                              <span>{appt.appointment_date}</span>
                              <span>·</span>
                              <span>{String(appt.appointment_time).slice(0, 5)}</span>
                            </p>
                            {appt.notes && (
                              <p className="text-[11px] text-muted-foreground/70 italic truncate">
                                "{appt.notes}"
                              </p>
                            )}
                          </div>
                          {(appt.status === 'pending' || appt.status === 'confirmed') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-400 hover:text-red-300 hover:bg-red-500/10 h-8 text-xs shrink-0"
                              onClick={() => handleCancelAppointment(appt.id)}
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1" />
                              {t('cancelAppointment')}
                            </Button>
                          )}
                          {appt.status === 'completed' && appt.points_awarded > 0 && (
                            <Badge variant="outline" className="text-[10px] border-green-500/30 text-green-400 shrink-0">
                              +{appt.points_awarded}
                            </Badge>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}

            {pastAppts.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] text-muted-foreground uppercase tracking-wider">{t('past')}</p>
                {pastAppts.slice(0, 10).map(appt => {
                  const clinicName = appt.clinic ? localizedName(appt.clinic, locale) : ''
                  const serviceName = appt.service ? localizedName(appt.service, locale) : t('noService')
                  return (
                    <Card key={appt.id} className="glass-card border-0 opacity-70">
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-semibold truncate">{clinicName}</p>
                              {statusBadge(appt.status)}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{serviceName}</p>
                            <p className="text-xs text-muted-foreground" dir="ltr">
                              {appt.appointment_date} · {String(appt.appointment_time).slice(0, 5)}
                            </p>
                          </div>
                          {appt.status === 'completed' && appt.points_awarded > 0 && (
                            <Badge variant="outline" className="text-[10px] border-green-500/30 text-green-400 shrink-0">
                              +{appt.points_awarded}
                            </Badge>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
