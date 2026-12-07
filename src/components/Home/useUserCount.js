import { useEffect, useState } from "react";
import { publicApi } from "../../api/axiosInstance";

let request;

const loadUserCount = () => {
  if (!request) {
    request = publicApi
      .get("/api/stats/users-count/")
      .then((res) => (typeof res.data?.count === "number" ? res.data.count : null))
      .catch(() => null);
  }
  return request;
};

const useUserCount = () => {
  const [userCount, setUserCount] = useState(null);

  useEffect(() => {
    let active = true;
    loadUserCount().then((count) => {
      if (active && count !== null) setUserCount(count);
    });
    return () => {
      active = false;
    };
  }, []);

  return userCount;
};

export default useUserCount;
