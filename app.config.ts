import { ConfigContext, ExpoConfig } from 'expo/config';

declare const require: (id: string) => {
  existsSync: (filePath: string) => boolean;
};

const nodeFs = require('node:fs');

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidGoogleServices =
    process.env.GOOGLE_SERVICES_JSON ||
    (nodeFs.existsSync('./google-services.json')
      ? './google-services.json'
      : undefined);

  const iosGoogleServices =
    process.env.GOOGLE_SERVICE_INFO_PLIST ||
    (nodeFs.existsSync('./GoogleService-Info.plist')
      ? './GoogleService-Info.plist'
      : undefined);

  const iosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME?.trim();

  const existingPlugins = config.plugins ?? [];
  const updatedPlugins = existingPlugins.map((plugin) => {
    if (
      plugin === '@react-native-google-signin/google-signin' &&
      iosUrlScheme
    ) {
      return [
        '@react-native-google-signin/google-signin',
        { iosUrlScheme },
      ] as [string, { iosUrlScheme: string }];
    }
    return plugin;
  });

  return {
    ...config,
    name: config.name ?? 'PlayWithPet',
    slug: config.slug ?? 'playwithpet',
    ios: {
      ...config.ios,
      bundleIdentifier: config.ios?.bundleIdentifier ?? 'com.playwithpet.app',
      ...(iosGoogleServices ? { googleServicesFile: iosGoogleServices } : {}),
    },
    android: {
      ...config.android,
      package: config.android?.package ?? 'com.playwithpet.app',
      ...(androidGoogleServices
        ? { googleServicesFile: androidGoogleServices }
        : {}),
    },
    plugins: updatedPlugins,
  };
};
