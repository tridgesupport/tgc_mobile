import React from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@tgc/core';
import { Body, Button, Group, ListRow } from '@tgc/ui';

type IconName = React.ComponentProps<typeof ListRow>['icon'];

const ITEMS: [string, string, string, IconName][] = [
  ['/admin-bespoke', 'Bespoke requests', 'Requests, invited makers, resend emails', 'brush-outline'],
  ['/ai', 'AI tools', 'Overview, quality, activity, descriptions, lessons', 'analytics-outline'],
  ['/hampers', 'Hampers', 'Show or hide hampers, review hamper images', 'gift-outline'],
  ['/api-keys', 'API keys', 'Generate and revoke keys', 'key-outline'],
  ['/pages', 'Website pages', 'Terms, privacy and other pages', 'document-text-outline'],
  ['/quality', 'Quality blockers', 'Photo and listing problems', 'alert-circle-outline'],
  ['/levels', 'Level changes', 'Preview and apply auto levels', 'git-branch-outline'],
  ['/account', 'Account', 'Change password', 'lock-closed-outline'],
];

export default function More() {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
      <Group>
        {ITEMS.map(([href, title, sub, icon]) => <ListRow key={href} icon={icon} title={title} sub={sub} onPress={() => router.push(href as any)} />)}
      </Group>
      <Body muted style={{ marginTop: 16 }}>{user?.email}</Body>
      <Button title="Log out" kind="ghost" onPress={() => logout()} />
    </ScrollView>
  );
}
