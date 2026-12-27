Pod::Spec.new do |s|
  s.name           = 'WooferEngine'
  s.version        = '0.1.0'
  s.summary        = "Woofer's engine for iPhone"
  s.license        = 'MIT'
  s.author         = 'Krish Gupta'
  s.homepage       = 'https://www.usewoofer.com'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/kreatzzz/woofer.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # built by scripts/engine-ios.sh from the Rust in mobile/engine.
  s.vendored_frameworks = 'WooferMobile.xcframework'
  s.frameworks = 'AVFoundation', 'AudioToolbox', 'CoreAudio', 'MediaPlayer', 'Security', 'SystemConfiguration'
  s.libraries = 'c++', 'resolv'

  s.source_files = '*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
