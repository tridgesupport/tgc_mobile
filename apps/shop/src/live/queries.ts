import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { addressApi, ordersApi, LIVE } from '../api';
import { useAuth } from '../session';

/** The signed-in customer's orders, read again each time the screen comes into view. */
export function useOrders() {
  const { user } = useAuth();
  const enabled = LIVE && !!user;
  const q = useQuery({ queryKey: ['orders', user?.id], queryFn: ordersApi.list, enabled });
  const { refetch } = q;
  useFocusEffect(useCallback(() => { if (enabled) void refetch(); }, [enabled, refetch]));
  return q;
}

export function useAddresses() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['addresses', user?.id], queryFn: addressApi.list, enabled: LIVE && !!user });
}
