import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';

// Auth
import LoginScreen        from '../screens/auth/LoginScreen';
import SignUpScreen       from '../screens/auth/SignUpScreen';
import OnboardingScreen   from '../screens/auth/OnboardingScreen';

// Main tabs (5 core tabs)
import HomeScreen         from '../screens/main/HomeScreen';
import FeedScreen         from '../screens/main/FeedScreen';
import MarketScreen       from '../screens/main/MarketScreen';
import ChatListScreen     from '../screens/main/ChatListScreen';
import ProfileScreen      from '../screens/main/ProfileScreen';

// Nested screens
import ChatRoomScreen     from '../screens/main/ChatRoomScreen';
import PostDetailScreen   from '../screens/main/PostDetailScreen';
import SellScreen         from '../screens/main/SellScreen';
import MyListingsScreen   from '../screens/main/MyListingsScreen';
import MarketDetailScreen from '../screens/main/MarketDetailScreen';
import EditProfileScreen  from '../screens/main/EditProfileScreen';
import ConnectionsScreen  from '../screens/main/ConnectionsScreen';
import OtherProfileScreen from '../screens/main/OtherProfileScreen';
import CollabScreen       from '../screens/main/CollabScreen';
import CreateProjectScreen from '../screens/main/CreateProjectScreen';
import ProjectDetailScreen from '../screens/main/ProjectDetailScreen';
import AdminScreen        from '../screens/admin/AdminScreen';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

const TAB_ICONS = {
  Home:   ['home',         'home-outline'],
  Feed:   ['layers',       'layers-outline'],
  Market: ['storefront',   'storefront-outline'],
  Chat:   ['chatbubble',   'chatbubble-outline'],
  Me:     ['person',       'person-outline'],
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          const [active, inactive] = TAB_ICONS[route.name] || ['ellipse', 'ellipse-outline'];
          return <Ionicons name={focused ? active : inactive} size={size} color={color} />;
        },
        tabBarActiveTintColor:   Colors.accent,
        tabBarInactiveTintColor: Colors.grey400,
        headerShown: false,
        tabBarStyle: {
          borderTopWidth: 1, borderTopColor: Colors.grey100,
          elevation: 0, backgroundColor: '#fff', height: 60, paddingBottom: 8,
        },
        tabBarLabelStyle: { fontFamily: 'Inter-SemiBold', fontSize: 10 },
      })}
    >
      <Tab.Screen name="Home"   component={HomeScreen} />
      <Tab.Screen name="Feed"   component={FeedScreen} />
      <Tab.Screen name="Market" component={MarketScreen} />
      <Tab.Screen name="Chat"   component={ChatListScreen} />
      <Tab.Screen name="Me"     component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login"  component={LoginScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
    </Stack.Navigator>
  );
}

export function OnboardingNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
    </Stack.Navigator>
  );
}

export function MainNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs"      component={MainTabs} />
      <Stack.Screen name="ChatRoom"      component={ChatRoomScreen} />
      <Stack.Screen name="PostDetail"    component={PostDetailScreen} />
      <Stack.Screen name="Sell"          component={SellScreen} />
      <Stack.Screen name="MyListings"    component={MyListingsScreen} />
      <Stack.Screen name="MarketDetail"  component={MarketDetailScreen} />
      <Stack.Screen name="EditProfile"   component={EditProfileScreen} />
      <Stack.Screen name="Connections"   component={ConnectionsScreen} />
      <Stack.Screen name="OtherProfile"  component={OtherProfileScreen} />
      <Stack.Screen name="Collab"        component={CollabScreen} />
      <Stack.Screen name="CreateProject" component={CreateProjectScreen} />
      <Stack.Screen name="ProjectDetail" component={ProjectDetailScreen} />
      <Stack.Screen name="Admin"         component={AdminScreen} />
    </Stack.Navigator>
  );
}
