import { useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function Index() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async () => {
      try {
        const loggedInUser = await AsyncStorage.getItem("loggedInUser");
        if (loggedInUser) {
          const u = JSON.parse(loggedInUser);
          router.replace({
            pathname: "/details",
            params: {
              email: u.email || "",
              initialCategory: u.newsPreference || "local",
            },
          });
          return;
        }

        const userCredentials = await AsyncStorage.getItem("userCredentials");
        if (userCredentials) {
          router.replace("/login");
        } else {
          router.replace("/signup");
        }
      } catch (error) {
        console.warn("Index auth check notice:", error);
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    };

    checkUser();
  }, [router]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#1A73E8" />
      </View>
    );
  }

  return null;
}
