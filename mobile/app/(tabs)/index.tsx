import { ActivityIndicator, FlatList, Image, Pressable, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";

async function getFeed() {
  const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/feed`);
  if (!response.ok) throw new Error("Feed unavailable");
  return response.json();
}

export default function HomeScreen() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["feed"], queryFn: getFeed });
  if (isLoading) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator /></View>;
  if (error) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Text>Could not load feed</Text><Pressable onPress={() => refetch()}><Text>Retry</Text></Pressable></View>;
  return (
    <FlatList
      data={data?.posts || []}
      keyExtractor={item => item.id}
      contentContainerStyle={{ backgroundColor: "#09090b", paddingBottom: 100 }}
      renderItem={({ item }) => (
        <View style={{ margin: 10 }}>
          <Text style={{ color: "white", fontWeight: "700" }}>{item.user?.name}</Text>
          {item.image ? <Image source={{ uri: item.image }} style={{ height: 420, borderRadius: 16, marginTop: 8 }} /> : null}
          <Text style={{ color: "white", marginTop: 8 }}>{item.text}</Text>
        </View>
      )}
    />
  );
}
