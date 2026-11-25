import React from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@tgc/core';
import { Body, Button, Card, Row } from '@tgc/ui';

const ITEMS: [string, string, string][] = [
  ['/admin-bespoke', 'Bespoke requests', 'Requests, invited makers, resend emails'],
  ['/ai', 'AI tools', 'Overview, quality, activity, descriptions, hamper ideas, lessons'],
  ['/hampers', 'Hampers', 'Show or hide hampers, review hamper images'],
  ['/api-keys', 'API keys', 'Generate and revoke keys'],
  ['/pages', 'Website pages', 'Terms, privacy and other pages'],
  ['/quality', 'Quality blockers', 'Photo and listing problems'],
  ['/levels', 'Level changes', 'Preview and apply auto levels'],
  ['/account', 'Account', 'Change password'],
];

export default function More() {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
      {ITEMS.map(([href, title, sub]) => (
        <Card key={href} onPress={() => router.push(href as any)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '600' }}>{title}</Body><Body muted>›</Body>
          </Row>
          <Body muted>{sub}</Body>
        </Card>
      ))}
      <Body muted style={{ marginTop: 16 }}>{user?.email}</Body>
      <Button title="Log out" kind="ghost" onPress={() => logout()} />
    </ScrollView>
  );
}
