import {memo, useCallback, useEffect} from 'react'
import {Pressable, useWindowDimensions, View} from 'react-native'
import {Image} from 'expo-image'
import Animated, {
  type AnimatedRef,
  useAnimatedRef,
} from 'react-native-reanimated'
import {useSafeAreaInsets} from 'react-native-safe-area-context'
import {utils} from '@bsky.app/alf'
import {type ModerationDecision} from '@bsky/sdk/moderation'
import {useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'

import {BACK_HITSLOP} from '#/lib/constants'
import {useHaptics} from '#/lib/haptics'
import {getHomeNavigationAction} from '#/lib/routes/navigation'
import {type NavigationProp} from '#/lib/routes/types'
import {type Shadow} from '#/state/cache/types'
import {useSession} from '#/state/session'
import {LoadingPlaceholder} from '#/view/com/util/LoadingPlaceholder'
import {UserAvatar} from '#/view/com/util/UserAvatar'
import {UserBanner} from '#/view/com/util/UserBanner'
import {atoms as a, platform, useBreakpoints, useTheme} from '#/alf'
import {Button} from '#/components/Button'
import {useDialogControl} from '#/components/Dialog'
import {ArrowLeft_Stroke2_Corner0_Rounded as ArrowLeftIcon} from '#/components/icons/Arrow'
import {useLightboxControls} from '#/components/Lightbox/state'
import {LabelsOnMe} from '#/components/moderation/LabelsOnMe'
import {ProfileHeaderAlerts} from '#/components/moderation/ProfileHeaderAlerts'
import {useAnalytics} from '#/analytics'
import {IS_IOS} from '#/env'
import {useActorStatus} from '#/features/liveNow'
import {EditLiveDialog} from '#/features/liveNow/components/EditLiveDialog'
import {LiveIndicator} from '#/features/liveNow/components/LiveIndicator'
import {LiveStatusDialog} from '#/features/liveNow/components/LiveStatusDialog'
import {
  getProfileCoverBlobUrl,
  useProfileCoverQuery,
} from '#/features/profileCovers/record'
import {extractAtprotoBlobCid} from '#/features/web3/identity'
import {type app} from '#/lexicons'
import {GrowableAvatar} from './GrowableAvatar'
import {GrowableBanner} from './GrowableBanner'
import {PROFILE_BANNER_HEIGHT} from './layout'
import {StatusBarShadow} from './StatusBarShadow'

interface Props {
  profile: Shadow<app.bsky.actor.defs.ProfileViewDetailed>
  moderation: ModerationDecision
  hideBackButton?: boolean
  isPlaceholderProfile?: boolean
}

let ProfileHeaderShell = ({
  children,
  profile,
  moderation,
  hideBackButton = false,
  isPlaceholderProfile,
}: React.PropsWithChildren<Props>): React.ReactNode => {
  const t = useTheme()
  const {gtMobile} = useBreakpoints()
  const ax = useAnalytics()
  const {currentAccount} = useSession()
  const isMe = currentAccount?.did === profile.did
  const {width} = useWindowDimensions()
  const {data: coverData} = useProfileCoverQuery(profile.did)
  const bannerCid = extractAtprotoBlobCid(profile.banner)
  const hasCurrentCover =
    !!coverData && bannerCid === coverData.record.desktopBannerCid
  const responsiveBanner =
    hasCurrentCover && coverData && width < 600
      ? getProfileCoverBlobUrl(
          coverData.pdsUrl,
          profile.did,
          coverData.record.mobileBanner,
        )
      : hasCurrentCover && coverData && width >= 1600
        ? getProfileCoverBlobUrl(
            coverData.pdsUrl,
            profile.did,
            coverData.record.tvBanner,
          )
        : undefined
  const bannerUri = responsiveBanner || profile.banner
  const {t: l} = useLingui()
  const {openLightbox} = useLightboxControls()
  const navigation = useNavigation<NavigationProp>()
  const {top: topInset} = useSafeAreaInsets()
  const haptics = useHaptics()
  const liveStatusControl = useDialogControl()

  const aviRef = useAnimatedRef()
  const bannerRef = useAnimatedRef()

  const onPressBack = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack()
    } else {
      navigation.dispatch(
        getHomeNavigationAction(navigation.getState(), 'navigate'),
      )
    }
  }, [navigation])

  const _openLightbox = useCallback(
    (
      uri: string,
      thumbRef: AnimatedRef,
      type: 'circle-avi' | 'rect-avi' | 'image' = 'circle-avi',
    ) => {
      openLightbox({
        images: [
          {
            uri,
            thumbUri: uri,
            cid: extractAtprotoBlobCid(uri),
            thumbRect: null,
            thumbRef,
            dimensions:
              type === 'circle-avi' || type === 'rect-avi'
                ? {
                    // It's fine if it's actually smaller but we know it's 1:1.
                    height: 1000,
                    width: 1000,
                  }
                : {
                    // Banner aspect ratio is 3:1
                    width: 3000,
                    height: 1000,
                  },
            thumbDimensions: null,
            type,
          },
        ],
        index: 0,
      })
    },
    [openLightbox],
  )

  const live = useActorStatus(profile)

  useEffect(() => {
    if (live.isActive) {
      ax.metric('live:view:profile', {subject: profile.did})
    }
  }, [ax, live.isActive, profile.did])

  const onPressAvi = useCallback(() => {
    if (live.isActive) {
      haptics.tap()
      ax.metric('live:card:open', {subject: profile.did, from: 'profile'})
      liveStatusControl.open()
    } else {
      const modui = moderation.ui('avatar')
      const avatar = profile.avatar
      const type = profile.associated?.labeler ? 'rect-avi' : 'circle-avi'
      if (avatar && !(modui.blur && modui.noOverride)) {
        _openLightbox(avatar, aviRef, type)
      }
    }
  }, [
    ax,
    profile,
    moderation,
    _openLightbox,
    aviRef,
    liveStatusControl,
    live,
    haptics,
  ])

  const onPressBanner = useCallback(() => {
    const modui = moderation.ui('banner')
    if (bannerUri && !(modui.blur && modui.noOverride)) {
      _openLightbox(bannerUri, bannerRef, 'image')
    }
  }, [bannerUri, moderation, _openLightbox, bannerRef])

  const backButton = !hideBackButton && (
    <Button
      testID="profileHeaderBackBtn"
      onPress={onPressBack}
      hitSlop={BACK_HITSLOP}
      label={l`Back`}
      style={[
        a.absolute,
        a.pointer,
        {
          top: platform({
            web: 10,
            default: topInset,
          }),
          left: platform({
            web: 18,
            default: 12,
          }),
        },
      ]}>
      {({hovered}) => (
        <View
          style={[
            a.align_center,
            a.justify_center,
            a.rounded_full,
            {
              width: 31,
              height: 31,
              backgroundColor: utils.alpha('#000', 0.5),
            },
            hovered && {
              backgroundColor: utils.alpha('#000', 0.75),
            },
          ]}>
          <ArrowLeftIcon size="lg" fill="white" />
        </View>
      )}
    </Button>
  )

  const profileAlerts = !isPlaceholderProfile ? (
    isMe ? (
      <LabelsOnMe
        labels={profile.labels}
        style={[
          a.px_lg,
          a.pt_xs,
          a.pb_sm,
          IS_IOS ? a.pointer_events_auto : {pointerEvents: 'box-none'},
        ]}
      />
    ) : (
      <ProfileHeaderAlerts
        moderation={moderation}
        profile={profile}
        style={[
          a.px_lg,
          a.pt_xs,
          a.pb_sm,
          IS_IOS ? a.pointer_events_auto : {pointerEvents: 'box-none'},
        ]}
      />
    )
  ) : null

  const avatar = (
    <GrowableAvatar style={[a.absolute, {top: 104, left: 10}]}>
      <Pressable
        testID="profileHeaderAviButton"
        onPress={onPressAvi}
        accessibilityRole="image"
        accessibilityLabel={l`View ${profile.handle}'s avatar`}
        accessibilityHint="">
        <View
          style={[
            t.atoms.bg,
            a.rounded_full,
            {
              width: 94,
              height: 94,
              borderWidth: live.isActive ? 3 : 2,
              borderColor: live.isActive
                ? t.palette.negative_500
                : t.atoms.bg.backgroundColor,
            },
            profile.associated?.labeler && a.rounded_md,
          ]}>
          <Animated.View ref={aviRef} collapsable={false}>
            <UserAvatar
              type={profile.associated?.labeler ? 'labeler' : 'user'}
              size={live.isActive ? 88 : 90}
              avatar={profile.avatar}
              moderation={moderation.ui('avatar')}
              noBorder
            />
            {live.isActive && <LiveIndicator size="large" />}
          </Animated.View>
        </View>
      </Pressable>
    </GrowableAvatar>
  )

  const liveDialog = live.isActive
    ? isMe
      ? (
          <EditLiveDialog
            control={liveStatusControl}
            status={live}
            embed={live.embed}
          />
        )
      : (
          <LiveStatusDialog
            control={liveStatusControl}
            status={live}
            embed={live.embed}
            profile={profile}
          />
        )
    : null

  const isMobile = width < 600
  const portraitBackgroundHeight = width * (16 / 9)

  return (
    <View style={t.atoms.bg} pointerEvents={IS_IOS ? 'auto' : 'box-none'}>
      {isMobile ? (
        <View
          style={[
            a.relative,
            {
              minHeight: portraitBackgroundHeight,
            },
          ]}>
          {!isPlaceholderProfile && bannerUri ? (
            <Pressable
              testID="userBannerImage"
              accessibilityRole="image"
              accessibilityLabel={l`View ${profile.handle}'s banner`}
              accessibilityHint=""
              onPress={isPlaceholderProfile ? undefined : onPressBanner}
              style={[
                a.absolute,
                a.top_0,
                a.left_0,
                a.right_0,
                {height: portraitBackgroundHeight},
              ]}>
              <Image
                source={{uri: bannerUri}}
                style={[a.w_full, a.h_full]}
                contentFit="cover"
                blurRadius={moderation.ui('banner').blur ? 100 : 0}
                accessibilityIgnoresInvertColors
              />
            </Pressable>
          ) : (
            <View
              testID="userBannerFallback"
              pointerEvents="none"
              style={[
                a.absolute,
                a.top_0,
                a.left_0,
                a.right_0,
                t.atoms.bg_contrast_25,
                {height: portraitBackgroundHeight},
              ]}
            />
          )}
          {!gtMobile && <StatusBarShadow />}
          {/* Preserve the banner's original slot while content overlays it. */}
          <View style={{height: PROFILE_BANNER_HEIGHT}} />
          {children}
          {profileAlerts}
          {avatar}
          {backButton}
          {liveDialog}
        </View>
      ) : (
        <>
          <View
            pointerEvents={IS_IOS ? 'auto' : 'box-none'}
            style={[a.relative, {height: PROFILE_BANNER_HEIGHT}]}>
            {!gtMobile && <StatusBarShadow />}
            <GrowableBanner
              testID={bannerUri ? 'userBannerImage' : 'userBannerFallback'}
              label={
                bannerUri
                  ? l`View profile banner`
                  : l`Profile banner placeholder`
              }
              onPress={isPlaceholderProfile ? undefined : onPressBanner}
              bannerRef={bannerRef}
              backButton={backButton}>
              {isPlaceholderProfile ? (
                <LoadingPlaceholder
                  width="100%"
                  height="100%"
                  style={{borderRadius: 0}}
                />
              ) : (
                <UserBanner
                  type={profile.associated?.labeler ? 'labeler' : 'default'}
                  banner={bannerUri}
                  moderation={moderation.ui('banner')}
                />
              )}
            </GrowableBanner>
          </View>
          {children}
          {profileAlerts}
          {avatar}
          {liveDialog}
        </>
      )}
    </View>
  )
}

ProfileHeaderShell = memo(ProfileHeaderShell)
export {ProfileHeaderShell}
