/** ساختار استاندارد پاسخ نقاط پایانی سرور (IApiResponse). */
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T | null
  message?: string | null
  errors?: string[] | null
}
