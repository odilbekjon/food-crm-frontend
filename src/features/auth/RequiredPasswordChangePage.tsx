import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { profileUpdated } from '@/app/slices/session'
import { Field } from '@/components/common/form'
import { PasswordInput } from '@/components/common/PasswordInput'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/I18nProvider'
import { ROLE_HOME_PATH } from '@/app/navigation'
import { AuthError, authApi } from '@/services/auth'
import { ApiError } from '@/services/http'
import { newPasswordSchema } from './schemas'
import { AuthLayout } from './AuthLayout'

export default function RequiredPasswordChangePage() {
  const t = useT()
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const user = useAppSelector((state) => state.session.user)
  const [submitError, setSubmitError] = useState('')
  const schema = useMemo(
    () =>
      z
        .object({
          current: z.string().min(1, t('profile.err.currentRequired')),
          next: newPasswordSchema(t),
          confirm: z.string(),
        })
        .refine((values) => values.next === values.confirm, { path: ['confirm'], message: t('auth.err.confirm') })
        .refine((values) => values.next !== values.current, { path: ['next'], message: t('profile.err.same') }),
    [t],
  )
  type Values = z.infer<typeof schema>
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { current: '', next: '', confirm: '' } })

  if (!user) return null
  if (!user.mustChangePassword) return <Navigate to={ROLE_HOME_PATH[user.role]} replace />

  const submit = async (values: Values) => {
    setSubmitError('')
    try {
      await authApi.changePassword(values.current, values.next)
      dispatch(profileUpdated({ ...user, mustChangePassword: false }))
      navigate(ROLE_HOME_PATH[user.role], { replace: true })
    } catch (error) {
      if (error instanceof AuthError && error.code === 'wrong_password') {
        setError('current', { message: t('profile.security.wrong') })
      } else {
        setSubmitError(error instanceof ApiError ? error.message : t('common.unknownError'))
      }
    }
  }

  return (
    <AuthLayout title={t('auth.forcePassword.title')} subtitle={t('auth.forcePassword.desc')}>
      <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
        <Field label={t('profile.security.current')} required error={errors.current?.message}>
          {(props) => <PasswordInput {...props} {...register('current')} autoComplete="current-password" />}
        </Field>
        <Field label={t('profile.security.new')} required error={errors.next?.message} hint={t('auth.field.passwordHint')}>
          {(props) => <PasswordInput {...props} {...register('next')} autoComplete="new-password" />}
        </Field>
        <Field label={t('profile.security.confirm')} required error={errors.confirm?.message}>
          {(props) => <PasswordInput {...props} {...register('confirm')} autoComplete="new-password" />}
        </Field>
        {submitError && <p role="alert" className="text-sm text-destructive">{submitError}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {t('auth.forcePassword.submit')}
        </Button>
      </form>
    </AuthLayout>
  )
}
